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
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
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
