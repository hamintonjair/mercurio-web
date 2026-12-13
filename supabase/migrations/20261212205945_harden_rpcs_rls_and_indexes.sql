-- 1. Endurecer las 6 funciones SECURITY DEFINER de escritura operativa con validación RBAC explícita
--    (evita que roles 'consulta' o 'mensajero' invoquen escrituras operativas por RPC).

create or replace function public.mercurio_cambiar_estado_guia(
  p_guia text,
  p_estado text,
  p_motivo text default null,
  p_documento integer default null,
  p_fecha date default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual text;
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_motivo text := left(coalesce(nullif(btrim(p_motivo), ''), 'SIN MOTIVO'), 70);
  v_permitido boolean := false;
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para cambiar el estado de guías' using errcode = '42501';
  end if;
  if p_guia is null or p_estado not in ('VERIFICADO','LIBERADO','ENTREGA','DEVOLUCION','RETENIDO','FALTANTE') then
    raise exception 'Guía o estado inválido' using errcode = '22023';
  end if;

  select estado into v_actual from legacy.principal where guia = p_guia for update;
  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;

  v_permitido := case p_estado
    when 'VERIFICADO' then v_actual = 'BASE DE DATOS'
    when 'RETENIDO' then v_actual in ('BASE DE DATOS','VERIFICADO','LIBERADO')
    when 'FALTANTE' then v_actual = 'BASE DE DATOS'
    when 'ENTREGA' then v_actual in ('EN ZONA','DEVOLUCION')
    when 'DEVOLUCION' then v_actual in ('EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA')
    when 'LIBERADO' then v_actual in ('EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','FALTANTE','RETENIDO')
    else false
  end;
  if not v_permitido then
    raise exception 'Transición no permitida: % → %', v_actual, p_estado using errcode = '22023';
  end if;
  if p_estado in ('RETENIDO','FALTANTE') and (p_documento is null or p_documento <= 0 or p_fecha is null) then
    raise exception 'Documento y fecha son obligatorios para retener o registrar faltante' using errcode = '22023';
  end if;
  if p_estado in ('ENTREGA','DEVOLUCION') and p_fecha is null then
    raise exception 'La fecha es obligatoria para entrega o devolución' using errcode = '22023';
  end if;
  if p_estado = 'ENTREGA' and v_actual = 'EN ZONA' and (p_documento is null or p_documento <= 0) then
    raise exception 'El documento de descargue es obligatorio para entregar desde zona' using errcode = '22023';
  end if;
  if p_estado = 'DEVOLUCION' and v_actual = 'EN ZONA' and (p_documento is null or p_documento <= 0) then
    raise exception 'El documento de descargue es obligatorio para devolver desde zona' using errcode = '22023';
  end if;

  update legacy.principal set
    estado_ant = v_actual,
    estado = p_estado,
    devolucion = case when p_estado = 'VERIFICADO' then 'N/A' else v_motivo end,
    f_verificacion = case when p_estado = 'VERIFICADO' then current_timestamp else f_verificacion end,
    f_liberacion = case when p_estado = 'LIBERADO' then current_timestamp else f_liberacion end,
    fechaentrega = case when p_estado in ('ENTREGA','DEVOLUCION','FALTANTE','RETENIDO') then p_fecha else fechaentrega end,
    doc_descargue = case when p_documento is not null then p_documento else doc_descargue end,
    f_descargue = case when p_estado in ('FALTANTE','RETENIDO') or (p_estado in ('ENTREGA','DEVOLUCION') and v_actual = 'EN ZONA') then current_timestamp else f_descargue end
  where guia = p_guia;

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  select p_guia, id_destinatario, p_estado, v_motivo, current_timestamp, current_timestamp,
    v_usuario, 'CAMBIO ESTADO WEB', coalesce(cod_mensa::text, '0')
  from legacy.principal where guia = p_guia;
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (p_guia, v_usuario, 'CAMBIO ESTADO WEB', current_timestamp);
end;
$$;

revoke all on function public.mercurio_cambiar_estado_guia(text, text, text, integer, date) from public, anon;
grant execute on function public.mercurio_cambiar_estado_guia(text, text, text, integer, date) to authenticated;

create or replace function public.mercurio_cargar_base_guias(
  p_filas jsonb,
  p_modo text default 'insertar'
)
returns table(fila integer, guia text, ok boolean, estado text, detalle text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_item jsonb;
  v_idx integer := 0;
  v_guia text;
  v_exists boolean;
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para cargar o actualizar bases de guías' using errcode = '42501';
  end if;

  if p_modo is null or p_modo not in ('insertar', 'actualizar') then
    raise exception 'Modo inválido: use insertar o actualizar' using errcode = '22023';
  end if;

  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then
    raise exception 'Envía al menos una fila para cargar' using errcode = '22023';
  end if;

  if jsonb_array_length(p_filas) > 500 then
    raise exception 'Cada lote admite hasta 500 filas' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_filas) loop
    v_idx := v_idx + 1;
    v_guia := left(nullif(btrim(coalesce(v_item ->> 'guia', '')), ''), 20);

    if v_guia is null then
      fila := v_idx; guia := ''; ok := false; estado := 'INVALIDO'; detalle := 'Número de guía vacío';
      return next;
      continue;
    end if;

    begin
      select exists(select 1 from legacy.principal p where p.guia = v_guia) into v_exists;

      if p_modo = 'insertar' then
        if v_exists then
          fila := v_idx; guia := v_guia; ok := false; estado := 'DUPLICADO'; detalle := 'La guía ya existe en principal';
          return next;
          continue;
        end if;

        insert into legacy.principal (
          guia, orden, remision, consecutivo, cod_cliente, remitente, producto, tipo,
          id_destinatario, destinatario, direccion, ciudad, barrio, telefono, prioridad,
          zona, fecham, comentario1, comentario2, peso, valor_cliente, valor_mensa,
          municipio, departamento, codigo_dane, fechaingreso, estado, devolucion
        ) values (
          v_guia,
          left(coalesce(nullif(btrim(v_item ->> 'orden'), ''), 'SIN ORDEN'), 70),
          coalesce(nullif(btrim(v_item ->> 'remision'), '')::integer, 0),
          left(coalesce(nullif(btrim(v_item ->> 'consecutivo'), ''), '0'), 70),
          coalesce(nullif(btrim(v_item ->> 'cod_cliente'), '')::integer, 0),
          left(coalesce(nullif(btrim(v_item ->> 'remitente'), ''), 'SIN NOMBRE'), 250),
          left(coalesce(nullif(btrim(v_item ->> 'producto'), ''), 'SIN DATOS'), 100),
          left(nullif(btrim(v_item ->> 'tipo'), ''), 100),
          left(coalesce(nullif(btrim(v_item ->> 'id_destinatario'), ''), 'SIN ID'), 30),
          left(coalesce(nullif(btrim(v_item ->> 'destinatario'), ''), 'SIN NOMBRE'), 250),
          left(coalesce(nullif(btrim(v_item ->> 'direccion'), ''), 'SIN DIRECCION'), 250),
          left(coalesce(nullif(btrim(v_item ->> 'ciudad'), ''), 'medellin / antioquia'), 100),
          left(nullif(btrim(v_item ->> 'barrio'), ''), 100),
          left(coalesce(nullif(btrim(v_item ->> 'telefono'), ''), 'SIN TELEFONO'), 100),
          left(nullif(btrim(v_item ->> 'prioridad'), ''), 100),
          left(coalesce(nullif(btrim(v_item ->> 'zona'), ''), '0'), 20),
          nullif(btrim(v_item ->> 'fecham'), '')::date,
          coalesce(v_item ->> 'comentario1', ''),
          coalesce(v_item ->> 'comentario2', ''),
          coalesce(nullif(btrim(v_item ->> 'peso'), '')::integer, 0),
          coalesce(nullif(btrim(v_item ->> 'valor_cliente'), '')::integer, 0),
          coalesce(nullif(btrim(v_item ->> 'valor_mensa'), '')::integer, 0),
          left(coalesce(nullif(btrim(v_item ->> 'municipio'), ''), '0'), 100),
          left(coalesce(nullif(btrim(v_item ->> 'departamento'), ''), '0'), 100),
          left(coalesce(nullif(btrim(v_item ->> 'codigo_dane'), ''), '00000'), 10),
          coalesce(nullif(btrim(v_item ->> 'fechaingreso'), '')::date, current_date),
          'BASE DE DATOS',
          'N/A'
        );

        insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
        select v_guia, p.id_destinatario, 'BASE DE DATOS', 'N/A', current_timestamp, current_timestamp,
          v_usuario, 'INGRESO BD MASIVO', '0'
        from legacy.principal p where p.guia = v_guia;

        insert into legacy.acciones (guia, usuario, accion, fecha)
        values (v_guia, v_usuario, 'INGRESO BD MASIVO', current_timestamp);

        fila := v_idx; guia := v_guia; ok := true; estado := 'INGRESADA'; detalle := 'Insertada en BASE DE DATOS';
        return next;

      else
        if not v_exists then
          fila := v_idx; guia := v_guia; ok := false; estado := 'NO EXISTE'; detalle := 'La guía no existe para actualizar';
          return next;
          continue;
        end if;

        update legacy.principal set
          orden = coalesce(left(nullif(btrim(v_item ->> 'orden'), ''), 70), orden),
          remision = coalesce(nullif(btrim(v_item ->> 'remision'), '')::integer, remision),
          consecutivo = coalesce(left(nullif(btrim(v_item ->> 'consecutivo'), ''), 70), consecutivo),
          cod_cliente = coalesce(nullif(btrim(v_item ->> 'cod_cliente'), '')::integer, cod_cliente),
          remitente = coalesce(left(nullif(btrim(v_item ->> 'remitente'), ''), 250), remitente),
          producto = coalesce(left(nullif(btrim(v_item ->> 'producto'), ''), 100), producto),
          tipo = coalesce(left(nullif(btrim(v_item ->> 'tipo'), ''), 100), tipo),
          id_destinatario = coalesce(left(nullif(btrim(v_item ->> 'id_destinatario'), ''), 30), id_destinatario),
          destinatario = coalesce(left(nullif(btrim(v_item ->> 'destinatario'), ''), 250), destinatario),
          direccion = coalesce(left(nullif(btrim(v_item ->> 'direccion'), ''), 250), direccion),
          ciudad = coalesce(left(nullif(btrim(v_item ->> 'ciudad'), ''), 100), ciudad),
          barrio = coalesce(left(nullif(btrim(v_item ->> 'barrio'), ''), 100), barrio),
          telefono = coalesce(left(nullif(btrim(v_item ->> 'telefono'), ''), 100), telefono),
          prioridad = coalesce(left(nullif(btrim(v_item ->> 'prioridad'), ''), 100), prioridad),
          zona = coalesce(left(nullif(btrim(v_item ->> 'zona'), ''), 20), zona),
          fecham = coalesce(nullif(btrim(v_item ->> 'fecham'), '')::date, fecham),
          comentario1 = coalesce(nullif(v_item ->> 'comentario1', ''), comentario1),
          comentario2 = coalesce(nullif(v_item ->> 'comentario2', ''), comentario2),
          peso = coalesce(nullif(btrim(v_item ->> 'peso'), '')::integer, peso),
          valor_cliente = coalesce(nullif(btrim(v_item ->> 'valor_cliente'), '')::integer, valor_cliente),
          valor_mensa = coalesce(nullif(btrim(v_item ->> 'valor_mensa'), '')::integer, valor_mensa),
          municipio = coalesce(left(nullif(btrim(v_item ->> 'municipio'), ''), 100), municipio),
          departamento = coalesce(left(nullif(btrim(v_item ->> 'departamento'), ''), 100), departamento),
          codigo_dane = coalesce(left(nullif(btrim(v_item ->> 'codigo_dane'), ''), 10), codigo_dane)
        where legacy.principal.guia = v_guia;

        insert into legacy.acciones (guia, usuario, accion, fecha)
        values (v_guia, v_usuario, 'ACTUALIZACION BD', current_timestamp);

        fila := v_idx; guia := v_guia; ok := true; estado := 'ACTUALIZADA'; detalle := 'Datos actualizados';
        return next;
      end if;

    exception when others then
      fila := v_idx; guia := v_guia; ok := false; estado := 'ERROR'; detalle := left(sqlerrm, 160);
      return next;
    end;
  end loop;
end;
$$;

revoke all on function public.mercurio_cargar_base_guias(jsonb, text) from public, anon;
grant execute on function public.mercurio_cargar_base_guias(jsonb, text) to authenticated;

create or replace function public.mercurio_cargar_guia(
  p_guia text,
  p_cod_mensa integer,
  p_documento integer,
  p_zona text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actual text;
  v_mensajero text;
  v_zona text := left(nullif(btrim(p_zona), ''), 120);
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para cargar guías a mensajeros' using errcode = '42501';
  end if;
  if p_guia is null or p_cod_mensa is null or p_documento is null or p_documento <= 0
      or v_zona is null then
    raise exception 'Guía, mensajero, documento y zona son obligatorios para el cargue' using errcode = '22023';
  end if;

  select coalesce(nullif(nombre, ''), concat_ws(' ', nombre1, nombre2, apellido1, apellido2))
    into v_mensajero
  from legacy.mensajero
  where cod_mensa = p_cod_mensa and activo = 's';
  if not found then
    raise exception 'El mensajero activo % no existe', p_cod_mensa using errcode = 'P0002';
  end if;

  select estado into v_actual from legacy.principal where guia = p_guia for update;
  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;
  if v_actual not in ('BASE DE DATOS', 'VERIFICADO', 'LIBERADO') then
    raise exception 'No se puede cargar una guía en estado %', v_actual using errcode = '22023';
  end if;

  update legacy.principal set
    estado_ant = v_actual,
    estado = 'EN ZONA',
    devolucion = 'N/A',
    cod_mensa = p_cod_mensa,
    mensajero = v_mensajero,
    doc_cargue = p_documento,
    f_cargue = current_timestamp,
    zona_cargue = v_zona
  where guia = p_guia;

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  select p_guia, id_destinatario, 'EN ZONA', 'N/A', current_timestamp, current_timestamp,
    v_usuario, 'CARGUE MENSAJERO', p_cod_mensa::text
  from legacy.principal where guia = p_guia;
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (p_guia, v_usuario, 'CARGUE MENSAJERO', current_timestamp);
end;
$$;

revoke all on function public.mercurio_cargar_guia(text, integer, integer, text) from public, anon;
grant execute on function public.mercurio_cargar_guia(text, integer, integer, text) to authenticated;

create or replace function public.mercurio_distribucion_bloque(
  p_guias text[],
  p_accion text,
  p_motivo text default null,
  p_cod_mensa integer default null,
  p_documento integer default null,
  p_zona text default null,
  p_fecha date default null
)
returns table(guia text, ok boolean, estado_anterior text, estado_nuevo text, detalle text, documento integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_motivo text := left(coalesce(nullif(btrim(p_motivo), ''), 'SIN MOTIVO'), 70);
  v_zona text := left(nullif(btrim(p_zona), ''), 120);
  v_fecha date := coalesce(p_fecha, current_date);
  v_mensajero text;
  v_doc integer := case when p_documento is not null and p_documento > 0 then p_documento else null end;
  v_guias text[];
  v_guia text;
  v_actual text;
  v_permitido boolean;
  v_needs_descargue boolean;
  v_accion_log text;
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para ejecutar distribución en bloque' using errcode = '42501';
  end if;

  if p_accion is null or p_accion not in (
    'VERIFICADO','EN ZONA','ENTREGA','ENTREGA EFECTIVA','DEVOLUCION','LIBERADO','RETENIDO','FALTANTE'
  ) then
    raise exception 'Acción de distribución en bloque inválida: %', coalesce(p_accion, '') using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct btrim(g)), array[]::text[])
    into v_guias
  from unnest(coalesce(p_guias, array[]::text[])) as g
  where nullif(btrim(g), '') is not null;

  if coalesce(array_length(v_guias, 1), 0) = 0 then
    raise exception 'Ingresa al menos un número de guía' using errcode = '22023';
  end if;
  if array_length(v_guias, 1) > 500 then
    raise exception 'El bloque admite hasta 500 guías por operación' using errcode = '22023';
  end if;

  if p_accion = 'EN ZONA' then
    if p_cod_mensa is null or v_zona is null then
      raise exception 'Para cargar en bloque indica mensajero y al menos una zona' using errcode = '22023';
    end if;
    select coalesce(nullif(nombre, ''), concat_ws(' ', nombre1, nombre2, apellido1, apellido2))
      into v_mensajero
    from legacy.mensajero
    where cod_mensa = p_cod_mensa and activo = 's';
    if not found then
      raise exception 'El mensajero activo % no existe', p_cod_mensa using errcode = 'P0002';
    end if;
  end if;

  v_accion_log := case when p_accion = 'EN ZONA' then 'CARGUE EN BLOQUE' else 'BLOQUE ' || p_accion end;

  foreach v_guia in array v_guias loop
    select p.estado into v_actual from legacy.principal p where p.guia = v_guia for update;
    if not found then
      guia := v_guia;
      ok := false;
      estado_anterior := null;
      estado_nuevo := null;
      detalle := 'No existe la guía';
      documento := v_doc;
      return next;
      continue;
    end if;

    v_permitido := case p_accion
      when 'VERIFICADO' then v_actual = 'BASE DE DATOS'
      when 'EN ZONA' then v_actual in ('BASE DE DATOS','VERIFICADO','LIBERADO')
      when 'ENTREGA' then v_actual in ('EN ZONA','DEVOLUCION')
      when 'ENTREGA EFECTIVA' then v_actual in ('EN ZONA','DEVOLUCION')
      when 'DEVOLUCION' then v_actual in ('EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','Ent. Bajo Puerta')
      when 'LIBERADO' then v_actual in ('EN ZONA','DEVOLUCION','ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','FALTANTE','RETENIDO')
      when 'RETENIDO' then v_actual in ('BASE DE DATOS','VERIFICADO','LIBERADO')
      when 'FALTANTE' then v_actual = 'BASE DE DATOS'
      else false
    end;

    if not v_permitido then
      guia := v_guia;
      ok := false;
      estado_anterior := v_actual;
      estado_nuevo := v_actual;
      detalle := format('Transición no permitida: %s → %s', v_actual, p_accion);
      documento := v_doc;
      return next;
      continue;
    end if;

    if p_accion = 'EN ZONA' then
      if v_doc is null then
        insert into legacy.cargue (usuario, cod_mensa, fecha)
        values (v_usuario, p_cod_mensa::text, current_timestamp)
        returning id into v_doc;
      end if;

      update legacy.principal set
        estado_ant = v_actual,
        estado = 'EN ZONA',
        devolucion = 'N/A',
        cod_mensa = p_cod_mensa,
        mensajero = v_mensajero,
        doc_cargue = v_doc,
        f_cargue = current_timestamp,
        zona_cargue = v_zona
      where legacy.principal.guia = v_guia;

      insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
      select v_guia, p.id_destinatario, 'EN ZONA', 'N/A', current_timestamp, current_timestamp,
        v_usuario, v_accion_log, p_cod_mensa::text
      from legacy.principal p where p.guia = v_guia;
    else
      v_needs_descargue := p_accion in ('FALTANTE','RETENIDO')
        or (p_accion in ('ENTREGA','ENTREGA EFECTIVA','DEVOLUCION') and v_actual = 'EN ZONA');

      if v_needs_descargue and v_doc is null then
        insert into legacy.descargue (usuario, fecha)
        values (v_usuario, current_timestamp)
        returning id into v_doc;
      end if;

      update legacy.principal set
        estado_ant = v_actual,
        estado = p_accion,
        devolucion = case when p_accion in ('VERIFICADO','ENTREGA EFECTIVA') then 'N/A' else v_motivo end,
        f_verificacion = case when p_accion = 'VERIFICADO' then current_timestamp else f_verificacion end,
        f_liberacion = case when p_accion = 'LIBERADO' then current_timestamp else f_liberacion end,
        fechaentrega = case when p_accion in ('ENTREGA','ENTREGA EFECTIVA','DEVOLUCION','FALTANTE','RETENIDO') then v_fecha else fechaentrega end,
        doc_descargue = case when v_needs_descargue and v_doc is not null then v_doc else doc_descargue end,
        f_descargue = case when v_needs_descargue then current_timestamp else f_descargue end
      where legacy.principal.guia = v_guia;

      insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
      select v_guia, p.id_destinatario, p_accion,
        case when p_accion in ('VERIFICADO','ENTREGA EFECTIVA') then 'N/A' else v_motivo end,
        current_timestamp, current_timestamp,
        v_usuario, v_accion_log, coalesce(p.cod_mensa::text, '0')
      from legacy.principal p where p.guia = v_guia;
    end if;

    insert into legacy.acciones (guia, usuario, accion, fecha)
    values (v_guia, v_usuario, v_accion_log, current_timestamp);

    guia := v_guia;
    ok := true;
    estado_anterior := v_actual;
    estado_nuevo := p_accion;
    detalle := 'Actualizada';
    documento := v_doc;
    return next;
  end loop;
end;
$$;

revoke all on function public.mercurio_distribucion_bloque(text[], text, text, integer, integer, text, date) from public, anon;
grant execute on function public.mercurio_distribucion_bloque(text[], text, text, integer, integer, text, date) to authenticated;

create or replace function public.mercurio_ingresar_guia(p_data jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guia text := nullif(btrim(p_data ->> 'guia'), '');
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para ingresar guías' using errcode = '42501';
  end if;
  if v_guia is null or length(v_guia) > 20 then
    raise exception 'La guía es obligatoria y admite hasta 20 caracteres' using errcode = '22023';
  end if;

  insert into legacy.principal (
    guia, orden, remision, producto, prioridad, cod_cliente, remitente, destinatario,
    telefono, direccion, ciudad, municipio, departamento, id_destinatario, estado,
    devolucion, valor_cliente, valor_mensa, tipo, peso, comentario1, comentario2,
    fechaingreso, codigo_dane, zona
  ) values (
    v_guia, coalesce(nullif(p_data ->> 'orden', ''), 'SIN ORDEN'),
    coalesce(nullif(p_data ->> 'remision', '')::integer, 0),
    coalesce(nullif(p_data ->> 'producto', ''), 'SIN DATOS'), nullif(p_data ->> 'prioridad', ''),
    coalesce(nullif(p_data ->> 'cod_cliente', '')::integer, 0),
    coalesce(nullif(p_data ->> 'remitente', ''), 'SIN NOMBRE'),
    coalesce(nullif(p_data ->> 'destinatario', ''), 'SIN NOMBRE'),
    coalesce(nullif(p_data ->> 'telefono', ''), 'SIN TELEFONO'),
    coalesce(nullif(p_data ->> 'direccion', ''), 'SIN DIRECCION'),
    coalesce(nullif(p_data ->> 'ciudad', ''), 'medellin / antioquia'),
    coalesce(nullif(p_data ->> 'municipio', ''), '0'),
    coalesce(nullif(p_data ->> 'departamento', ''), '0'),
    coalesce(nullif(p_data ->> 'id_destinatario', ''), 'SIN ID'),
    'BASE DE DATOS', 'N/A',
    coalesce(nullif(p_data ->> 'valor_cliente', '')::integer, 0),
    coalesce(nullif(p_data ->> 'valor_mensa', '')::integer, 0),
    nullif(p_data ->> 'tipo', ''), coalesce(nullif(p_data ->> 'peso', '')::integer, 0),
    coalesce(p_data ->> 'comentario1', ''), coalesce(p_data ->> 'comentario2', ''),
    coalesce(nullif(p_data ->> 'fechaingreso', '')::date, current_date),
    coalesce(nullif(p_data ->> 'codigo_dane', ''), '00000'),
    coalesce(nullif(p_data ->> 'zona', ''), '0')
  );

  insert into legacy.gestion (guia, estado, motivo, usuario, accion, f_ingreso, f_estado, cod_mensa)
  values (v_guia, 'BASE DE DATOS', 'N/A', v_usuario, 'INGRESO BD', current_timestamp, current_timestamp, '0');
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (v_guia, v_usuario, 'INGRESO BD', current_timestamp);
  return v_guia;
end;
$$;

revoke all on function public.mercurio_ingresar_guia(jsonb) from public, anon;
grant execute on function public.mercurio_ingresar_guia(jsonb) to authenticated;

create or replace function public.mercurio_registrar_entrega(
  p_guia text,
  p_estado text,
  p_fecha date,
  p_imagen text,
  p_imagen2 text,
  p_comentario text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_destinatario text;
  v_cod_mensa integer;
begin
  if not public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']) then
    raise exception 'No tienes permisos para registrar pruebas de entrega administrativas' using errcode = '42501';
  end if;
  if nullif(btrim(p_guia), '') is null or length(p_guia) > 20 then
    raise exception 'La guía es obligatoria y admite hasta 20 caracteres' using errcode = '22023';
  end if;
  if p_estado not in ('ENTREGA EFECTIVA', 'ENTREGA BAJO PUERTA') then
    raise exception 'Estado de entrega inválido' using errcode = '22023';
  end if;
  if length(coalesce(p_imagen, '')) > 200 or length(coalesce(p_imagen2, '')) > 200
      or length(coalesce(p_comentario, '')) > 200 then
    raise exception 'Las imágenes admiten 200 caracteres y el comentario 200' using errcode = '22023';
  end if;

  select id_destinatario, cod_mensa
    into v_destinatario, v_cod_mensa
  from legacy.principal
  where guia = p_guia
  for update;
  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;

  update legacy.principal
  set imagen = nullif(btrim(p_imagen), ''),
      imagen2 = nullif(btrim(p_imagen2), ''),
      estado = p_estado,
      devolucion = 'N/A',
      fechaentrega = coalesce(p_fecha, current_date),
      f_descargue = current_timestamp,
      comentario1 = coalesce(nullif(btrim(p_comentario), ''), comentario1)
  where guia = p_guia;

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  values (p_guia, v_destinatario, p_estado, 'N/A', current_timestamp, current_timestamp,
      v_usuario, 'PRUEBA DE ENTREGA WEB', coalesce(v_cod_mensa::text, '0'));
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (p_guia, v_usuario, 'PRUEBA DE ENTREGA WEB', current_timestamp);
end;
$$;

revoke all on function public.mercurio_registrar_entrega(text, text, date, text, text, text) from public, anon;
grant execute on function public.mercurio_registrar_entrega(text, text, date, text, text, text) to authenticated;

-- 2. Optimizar política RLS "Mercurio access principal" con InitPlan (select ...)
drop policy if exists "Mercurio access principal" on legacy.principal;
create policy "Mercurio access principal"
on legacy.principal
for all
to authenticated
using (
  (select public.has_mercurio_access())
  and (
    coalesce((select auth.jwt()) -> 'app_metadata' ->> 'mercurio_role', '') <> 'mensajero'
    or cod_mensa = (select public.current_mercurio_cod_mensa())
  )
)
with check (
  (select public.has_mercurio_access())
  and coalesce((select auth.jwt()) -> 'app_metadata' ->> 'mercurio_role', '') <> 'mensajero'
);

-- 3. Claves primarias naturales en tablas legadas con columnas NOT NULL compatibles
--    (tmp_incongruencias y tmp_munizon se conservan sin PK por ser tablas temporales de trabajo
--    con posibles duplicados / columnas nulas según el DDL original de Java).
alter table legacy.tbl_usuarios_permisos
  add constraint tbl_usuarios_permisos_pkey primary key (usuario, menu, tipo);

alter table legacy.tmp_nomina
  add constraint tmp_nomina_pkey primary key (usuario, guia);

-- 4. Eliminar índice sin uso en legacy.productos (ninguna consulta Java ni React filtra por nombre+cliente)
drop index if exists legacy.productos_nombre_cliente_idx;

notify pgrst, 'reload schema';
