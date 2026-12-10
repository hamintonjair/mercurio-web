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
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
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

create or replace function public.mercurio_cambiar_estado_guia(
  p_guia text,
  p_estado text,
  p_motivo text default null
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
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;
  if p_guia is null or p_estado not in (
    'BASE DE DATOS','VERIFICADO','LIBERADO','EN ZONA','ENTREGA',
    'ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','DEVOLUCION','RETENIDO','FALTANTE'
  ) then
    raise exception 'Guía o estado inválido' using errcode = '22023';
  end if;

  select estado into v_actual from legacy.principal where guia = p_guia for update;
  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;

  v_permitido := case v_actual
    when 'BASE DE DATOS' then p_estado in ('VERIFICADO','RETENIDO','EN ZONA','FALTANTE')
    when 'VERIFICADO' then p_estado in ('EN ZONA','RETENIDO')
    when 'LIBERADO' then p_estado in ('EN ZONA','RETENIDO')
    when 'EN ZONA' then p_estado in ('ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','DEVOLUCION','FALTANTE','RETENIDO','LIBERADO')
    when 'DEVOLUCION' then p_estado in ('ENTREGA','ENTREGA EFECTIVA','LIBERADO','EN ZONA')
    when 'RETENIDO' then p_estado in ('LIBERADO','EN ZONA')
    when 'FALTANTE' then p_estado in ('LIBERADO')
    when 'ENTREGA' then p_estado in ('DEVOLUCION','LIBERADO')
    when 'ENTREGA EFECTIVA' then p_estado in ('DEVOLUCION','LIBERADO')
    when 'ENTREGA BAJO PUERTA' then p_estado in ('DEVOLUCION','LIBERADO')
    else false
  end;
  if not v_permitido then
    raise exception 'Transición no permitida: % → %', v_actual, p_estado using errcode = '22023';
  end if;

  update legacy.principal set
    estado_ant = v_actual,
    estado = p_estado,
    devolucion = v_motivo,
    f_verificacion = case when p_estado = 'VERIFICADO' then current_timestamp else f_verificacion end,
    f_cargue = case when p_estado = 'EN ZONA' then current_timestamp else f_cargue end,
    f_liberacion = case when p_estado = 'LIBERADO' then current_timestamp else f_liberacion end,
    f_retorno = case when p_estado = 'DEVOLUCION' then current_timestamp else f_retorno end,
    fechaentrega = case when p_estado in ('ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA','FALTANTE','RETENIDO') then current_date else fechaentrega end,
    f_descargue = case when p_estado in ('FALTANTE','RETENIDO') then current_timestamp else f_descargue end
  where guia = p_guia;

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  select p_guia, id_destinatario, p_estado, v_motivo, current_timestamp, current_timestamp,
    v_usuario, 'CAMBIO ESTADO WEB', coalesce(cod_mensa::text, '0')
  from legacy.principal where guia = p_guia;
  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (p_guia, v_usuario, 'CAMBIO ESTADO WEB', current_timestamp);
end;
$$;

revoke all on function public.mercurio_ingresar_guia(jsonb) from public, anon;
revoke all on function public.mercurio_cambiar_estado_guia(text, text, text) from public, anon;
grant execute on function public.mercurio_ingresar_guia(jsonb) to authenticated;
grant execute on function public.mercurio_cambiar_estado_guia(text, text, text) to authenticated;
