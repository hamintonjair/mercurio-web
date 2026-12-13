create or replace function public.mercurio_mensajero_registrar_gestion(
  p_guia text,
  p_estado text,
  p_motivo text default null,
  p_observacion text default null,
  p_imagen text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cod integer := public.current_mercurio_cod_mensa();
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'MENSAJERO'), 70);
  v_actual text;
  v_guia_cod integer;
  v_doc integer;
  v_motivo text := left(coalesce(nullif(btrim(p_motivo), ''), 'SIN MOTIVO'), 70);
  v_obs text := left(nullif(btrim(p_observacion), ''), 250);
  v_img text := left(nullif(btrim(p_imagen), ''), 255);
begin
  if not public.has_mercurio_access() or v_cod is null then
    raise exception 'Requiere una cuenta de mensajero vinculada' using errcode = '42501';
  end if;

  if p_estado is null or p_estado not in ('ENTREGA', 'ENTREGA EFECTIVA', 'DEVOLUCION') then
    raise exception 'Estado inválido para gestión de mensajero' using errcode = '22023';
  end if;

  select p.estado, p.cod_mensa
    into v_actual, v_guia_cod
  from legacy.principal p
  where p.guia = btrim(p_guia)
  for update;

  if not found then
    raise exception 'No existe la guía %', p_guia using errcode = 'P0002';
  end if;

  if v_guia_cod is distinct from v_cod then
    raise exception 'Esta guía no está asignada a tu código de mensajero' using errcode = '42501';
  end if;

  if v_actual <> 'EN ZONA' then
    raise exception 'Esta guía ya fue gestionada (%). Solo oficina puede liberarla y reasignarla.', v_actual using errcode = '22023';
  end if;

  insert into legacy.descargue (usuario, fecha)
  values (v_usuario, current_timestamp)
  returning id into v_doc;

  update legacy.principal set
    estado_ant = v_actual,
    estado = p_estado,
    devolucion = case when p_estado in ('ENTREGA', 'ENTREGA EFECTIVA') then 'N/A' else v_motivo end,
    fechaentrega = current_date,
    doc_descargue = v_doc,
    f_descargue = current_timestamp,
    imagen = coalesce(v_img, imagen),
    comentario2 = coalesce(v_obs, comentario2)
  where guia = btrim(p_guia);

  insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
  select p.guia, p.id_destinatario, p_estado,
    case when p_estado in ('ENTREGA', 'ENTREGA EFECTIVA') then 'N/A' else v_motivo end,
    current_timestamp, current_timestamp, v_usuario, 'PORTAL MENSAJERO', v_cod::text
  from legacy.principal p where p.guia = btrim(p_guia);

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (btrim(p_guia), v_usuario, 'PORTAL MENSAJERO: ' || p_estado, current_timestamp);

  return v_doc;
end;
$$;
