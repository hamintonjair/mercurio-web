create or replace function public.mercurio_cerrar_retorno_fisico(p_documento integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_dest text;
  v_estado text;
  v_count integer := 0;
  v_rec record;
begin
  if not public.has_mercurio_role(array['admin','operador']) then
    raise exception 'Requiere rol administrador u operador' using errcode = '42501';
  end if;

  select d.destinatario, d.estado
    into v_dest, v_estado
  from legacy.documento_devolucion d
  where d.documento = p_documento
  for update;

  if not found then
    raise exception 'No existe el documento de devolución #%', p_documento using errcode = 'P0002';
  end if;

  if v_estado <> 'abierto' then
    raise exception 'El documento #% ya está cerrado', p_documento using errcode = '22023';
  end if;

  if not exists (select 1 from legacy.retorno_fisicos where documento = p_documento) then
    raise exception 'Empaca al menos una guía antes de cerrar el documento' using errcode = '22023';
  end if;

  update legacy.documento_devolucion
  set estado = 'cerrado'
  where documento = p_documento;

  for v_rec in
    select distinct btrim(r.guia) as guia
    from legacy.retorno_fisicos r
    where r.documento = p_documento and nullif(btrim(r.guia), '') is not null
  loop
    update legacy.principal
    set estado_ant = estado,
        estado = 'RETORNO FISICO',
        devolucion = left('RETORNO DOC #' || p_documento || ' · ' || coalesce(v_dest, ''), 70),
        fechaentrega = current_date
    where guia = v_rec.guia;

    if found then
      v_count := v_count + 1;
      insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
      select p.guia, p.id_destinatario, 'RETORNO FISICO',
        left('RETORNO DOC #' || p_documento || ' · ' || coalesce(v_dest, ''), 70),
        current_timestamp, current_timestamp, v_usuario, 'DEVOLUCION FISICA', coalesce(p.cod_mensa::text, '0')
      from legacy.principal p where p.guia = v_rec.guia;

      insert into legacy.acciones (guia, usuario, accion, fecha)
      values (v_rec.guia, v_usuario, left('RETORNO FISICO DOC #' || p_documento, 70), current_timestamp);
    end if;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.mercurio_cerrar_retorno_fisico(integer) from public, anon;
grant execute on function public.mercurio_cerrar_retorno_fisico(integer) to authenticated;

create or replace function public.mercurio_despachar_lote(p_despacho integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_estado text;
  v_dest_id integer;
  v_dest_nombre text;
  v_dest_ciudad text;
  v_count integer := 0;
  v_rec record;
begin
  if not public.has_mercurio_role(array['admin','operador']) then
    raise exception 'Requiere rol administrador u operador' using errcode = '42501';
  end if;

  select d.estado, d.destinatario
    into v_estado, v_dest_id
  from legacy.tbl_despacho d
  where d.id = p_despacho
  for update;

  if not found then
    raise exception 'No existe el despacho #%', p_despacho using errcode = 'P0002';
  end if;

  if v_estado = 'DESPACHADO' then
    raise exception 'El despacho #% ya fue despachado', p_despacho using errcode = '22023';
  end if;

  select dest.destinatario, dest.ciudad
    into v_dest_nombre, v_dest_ciudad
  from legacy.tbl_despacho_destinatarios dest
  where dest.id = v_dest_id;

  update legacy.tbl_despacho
  set estado = 'DESPACHADO',
      "fechaDespacho" = current_timestamp
  where id = p_despacho;

  for v_rec in
    select distinct btrim(p.guia) as guia
    from legacy.tbl_despacho_pistoleo p
    where p.despacho = p_despacho and nullif(btrim(p.guia), '') is not null
  loop
    update legacy.principal
    set estado_ant = estado,
        estado = 'DESPACHADO',
        devolucion = left('DESPACHO #' || p_despacho || ' · ' || coalesce(v_dest_ciudad, v_dest_nombre, ''), 70)
    where guia = v_rec.guia;

    if found then
      v_count := v_count + 1;
      insert into legacy.gestion (guia, id_destinatario, estado, motivo, f_ingreso, f_estado, usuario, accion, cod_mensa)
      select pr.guia, pr.id_destinatario, 'DESPACHADO',
        left('DESPACHO #' || p_despacho || ' · ' || coalesce(v_dest_ciudad, v_dest_nombre, ''), 70),
        current_timestamp, current_timestamp, v_usuario, 'DESPACHO REGIONAL', coalesce(pr.cod_mensa::text, '0')
      from legacy.principal pr where pr.guia = v_rec.guia;

      insert into legacy.acciones (guia, usuario, accion, fecha)
      values (v_rec.guia, v_usuario, left('DESPACHO #' || p_despacho || ' · ' || coalesce(v_dest_ciudad, ''), 70), current_timestamp);
    end if;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.mercurio_despachar_lote(integer) from public, anon;
grant execute on function public.mercurio_despachar_lote(integer) to authenticated;
