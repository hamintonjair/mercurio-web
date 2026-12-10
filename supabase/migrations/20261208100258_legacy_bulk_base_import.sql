create or replace function public.mercurio_cargar_base_guias(
  p_filas jsonb,
  p_modo text default 'insertar'
)
returns table (
  fila integer,
  guia text,
  ok boolean,
  estado text,
  detalle text
)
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
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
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
