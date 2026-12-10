create or replace function public.current_mercurio_cod_mensa()
returns integer
language sql
stable
set search_path = ''
as $$
  select case
    when (auth.jwt() -> 'app_metadata' ->> 'cod_mensa') ~ '^[0-9]+$'
      then (auth.jwt() -> 'app_metadata' ->> 'cod_mensa')::integer
    else null
  end;
$$;

revoke all on function public.current_mercurio_cod_mensa() from public, anon;
grant execute on function public.current_mercurio_cod_mensa() to authenticated;

drop policy if exists "Mercurio access principal" on legacy.principal;
create policy "Mercurio access principal"
on legacy.principal
for all
to authenticated
using (
  public.has_mercurio_access()
  and (
    coalesce(auth.jwt() -> 'app_metadata' ->> 'mercurio_role', '') <> 'mensajero'
    or cod_mensa = public.current_mercurio_cod_mensa()
  )
)
with check (
  public.has_mercurio_access()
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'mercurio_role', '') <> 'mensajero'
);

drop function if exists public.mercurio_listar_usuarios_web();
create or replace function public.mercurio_listar_usuarios_web()
returns table (
  id uuid,
  email text,
  mercurio_access boolean,
  mercurio_role text,
  cod_mensa integer,
  email_confirmed boolean,
  last_sign_in_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para gestionar usuarios' using errcode = '42501';
  end if;

  return query
  select
    u.id,
    u.email::text,
    coalesce((u.raw_app_meta_data ->> 'mercurio_access')::boolean, false) as mercurio_access,
    coalesce(u.raw_app_meta_data ->> 'mercurio_role', '') as mercurio_role,
    case
      when (u.raw_app_meta_data ->> 'cod_mensa') ~ '^[0-9]+$'
        then (u.raw_app_meta_data ->> 'cod_mensa')::integer
      else null
    end as cod_mensa,
    u.email_confirmed_at is not null as email_confirmed,
    u.last_sign_in_at,
    u.created_at
  from auth.users u
  order by u.created_at asc;
end;
$$;

revoke all on function public.mercurio_listar_usuarios_web() from public, anon;
grant execute on function public.mercurio_listar_usuarios_web() to authenticated;

drop function if exists public.mercurio_crear_usuario_web(text, text, text, text);
create or replace function public.mercurio_crear_usuario_web(
  p_email text,
  p_password text,
  p_nombre text default null,
  p_role text default 'operador',
  p_cod_mensa integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_email text := lower(nullif(btrim(p_email), ''));
  v_nombre text := left(coalesce(nullif(btrim(p_nombre), ''), split_part(coalesce(v_email, ''), '@', 1)), 120);
  v_user_id uuid;
  v_app_meta jsonb;
  v_mensa_nombre text;
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para crear usuarios' using errcode = '42501';
  end if;

  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'Ingresa un correo electrónico válido' using errcode = '22023';
  end if;

  if p_password is null or length(p_password) < 8 then
    raise exception 'La contraseña debe tener al menos 8 caracteres' using errcode = '22023';
  end if;

  if p_role is null or p_role not in ('admin','operador','facturacion','contabilidad','consulta','mensajero') then
    raise exception 'Rol inválido' using errcode = '22023';
  end if;

  if exists(select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Ya existe un usuario con el correo %', v_email using errcode = '23505';
  end if;

  v_app_meta := jsonb_build_object(
    'provider', 'email',
    'providers', array['email'],
    'mercurio_access', true,
    'mercurio_role', p_role
  );

  if p_role = 'mensajero' then
    if p_cod_mensa is null or p_cod_mensa <= 0 then
      raise exception 'Para crear un acceso de mensajero debes vincularlo desde el módulo Mensajeros' using errcode = '22023';
    end if;
    select coalesce(nullif(nombre, ''), concat_ws(' ', nombre1, nombre2, apellido1, apellido2))
      into v_mensa_nombre
    from legacy.mensajero
    where cod_mensa = p_cod_mensa;
    if not found then
      raise exception 'El mensajero con código % no existe', p_cod_mensa using errcode = 'P0002';
    end if;
    if exists(select 1 from auth.users where (raw_app_meta_data ->> 'cod_mensa') = p_cod_mensa::text) then
      raise exception 'El mensajero % ya tiene una cuenta web creada', p_cod_mensa using errcode = '23505';
    end if;
    v_nombre := left(coalesce(nullif(btrim(p_nombre), ''), v_mensa_nombre, v_nombre), 120);
    v_app_meta := v_app_meta || jsonb_build_object('cod_mensa', p_cod_mensa);
  end if;

  v_user_id := gen_random_uuid();

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    v_app_meta,
    jsonb_build_object('full_name', v_nombre),
    now(),
    now(),
    '', '', '', ''
  );

  insert into auth.identities (
    provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    v_user_id::text,
    v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
    'email',
    now(),
    now(),
    now()
  );

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (left(v_email, 20), v_actor, left('CREAR USUARIO WEB: ' || p_role || coalesce(' #' || p_cod_mensa::text, ''), 70), current_timestamp);

  return v_user_id;
end;
$$;

revoke all on function public.mercurio_crear_usuario_web(text, text, text, text, integer) from public, anon;
grant execute on function public.mercurio_crear_usuario_web(text, text, text, text, integer) to authenticated;

create or replace function public.mercurio_actualizar_acceso_usuario(
  p_user_id uuid,
  p_access boolean,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_target_email text;
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para modificar accesos' using errcode = '42501';
  end if;

  if p_role is null or p_role not in ('admin','operador','facturacion','contabilidad','consulta','mensajero') then
    raise exception 'Rol inválido: use admin, operador, facturacion, contabilidad, consulta o mensajero' using errcode = '22023';
  end if;

  if p_user_id = auth.uid() and (not coalesce(p_access, false) or p_role <> 'admin') then
    raise exception 'No puedes revocar tu propio acceso de administrador' using errcode = '22023';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('mercurio_access', coalesce(p_access, false), 'mercurio_role', p_role),
      updated_at = now()
  where id = p_user_id
  returning email::text into v_target_email;

  if not found then
    raise exception 'Usuario no encontrado' using errcode = 'P0002';
  end if;

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (
    left(coalesce(v_target_email, p_user_id::text), 20),
    v_usuario,
    left('ACCESO WEB: ' || p_role || ' (' || case when coalesce(p_access, false) then 'ACTIVO' else 'INACTIVO' end || ')', 70),
    current_timestamp
  );
end;
$$;

create or replace function public.mercurio_mis_entregas()
returns table (
  guia text,
  remitente text,
  destinatario text,
  telefono text,
  direccion text,
  municipio text,
  zona_cargue text,
  doc_cargue integer,
  estado text,
  devolucion text,
  f_cargue timestamp,
  fechaentrega date,
  imagen text,
  comentario1 text,
  comentario2 text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cod integer := public.current_mercurio_cod_mensa();
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;
  if v_cod is null then
    raise exception 'Esta cuenta no está vinculada a un mensajero' using errcode = '42501';
  end if;

  return query
  select
    p.guia::text,
    p.remitente::text,
    p.destinatario::text,
    p.telefono::text,
    p.direccion::text,
    p.municipio::text,
    p.zona_cargue::text,
    p.doc_cargue,
    p.estado::text,
    p.devolucion::text,
    p.f_cargue,
    p.fechaentrega,
    p.imagen::text,
    p.comentario1::text,
    p.comentario2::text
  from legacy.principal p
  where p.cod_mensa = v_cod
  order by
    case when p.estado = 'EN ZONA' then 0 else 1 end,
    p.f_cargue desc nulls last,
    p.guia desc
  limit 200;
end;
$$;

revoke all on function public.mercurio_mis_entregas() from public, anon;
grant execute on function public.mercurio_mis_entregas() to authenticated;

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

  if v_actual not in ('EN ZONA', 'DEVOLUCION') then
    raise exception 'No se puede gestionar una guía en estado %', v_actual using errcode = '22023';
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

revoke all on function public.mercurio_mensajero_registrar_gestion(text, text, text, text, text) from public, anon;
grant execute on function public.mercurio_mensajero_registrar_gestion(text, text, text, text, text) to authenticated;

create or replace function public.mercurio_dashboard_legado()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.has_mercurio_access() then
    raise exception 'Acceso Mercurio requerido' using errcode = '42501';
  end if;

  with status_counts as (
    select estado, count(*)::bigint as total
    from legacy.principal
    group by estado
  ), days as (
    select gs.day::date as day
    from generate_series(current_date - 6, current_date, interval '1 day') as gs(day)
  ), daily as (
    select d.day,
      count(p.guia) filter (where p.fechaingreso = d.day)::bigint as ingreso,
      count(p.guia) filter (where p.fechaentrega = d.day and p.estado in ('ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA'))::bigint as entrega
    from days d
    left join legacy.principal p on p.fechaingreso = d.day or p.fechaentrega = d.day
    group by d.day
  ), recent as (
    select guia, destinatario, municipio, departamento, producto, estado, fechaingreso, mensajero, zona_cargue
    from legacy.principal
    order by fechaingreso desc nulls last, guia desc
    limit 5
  )
  select jsonb_build_object(
    'counts', jsonb_build_object(
      'today', (select count(*) from legacy.principal where fechaingreso = current_date),
      'delivered', (select count(*) from legacy.principal where fechaentrega = current_date and estado in ('ENTREGA','ENTREGA EFECTIVA','ENTREGA BAJO PUERTA')),
      'pending', (select count(*) from legacy.principal where estado in ('BASE DE DATOS','VERIFICADO','LIBERADO','EN ZONA')),
      'exceptions', (select count(*) from legacy.principal where estado in ('DEVOLUCION','RETENIDO','FALTANTE'))
    ),
    'statusCounts', coalesce((select jsonb_object_agg(coalesce(estado, 'SIN ESTADO'), total) from status_counts), '{}'::jsonb),
    'bars', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'ingreso', ingreso, 'entrega', entrega) order by day) from daily), '[]'::jsonb),
    'shipments', coalesce((select jsonb_agg(jsonb_build_object('guia', guia, 'destinatario', destinatario, 'municipio', municipio, 'departamento', departamento, 'producto', producto, 'estado', estado, 'fechaingreso', fechaingreso, 'mensajero', mensajero, 'zona_cargue', zona_cargue) order by fechaingreso desc nulls last, guia desc) from recent), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
