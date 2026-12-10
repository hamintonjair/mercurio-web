alter table legacy.principal
  alter column zona_cargue type varchar(120);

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
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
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

create or replace function public.mercurio_distribucion_bloque(
  p_guias text[],
  p_accion text,
  p_motivo text default null,
  p_cod_mensa integer default null,
  p_documento integer default null,
  p_zona text default null,
  p_fecha date default null
)
returns table (
  guia text,
  ok boolean,
  estado_anterior text,
  estado_nuevo text,
  detalle text,
  documento integer
)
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
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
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
