-- Habilitar edición y eliminación segura de usuarios web (administrativos y mensajeros)
-- Protege las cuentas con rol 'admin' para que no puedan ser editadas ni eliminadas desde el panel.

drop function if exists public.mercurio_listar_usuarios_web();
create or replace function public.mercurio_listar_usuarios_web()
returns table (
  id uuid,
  email text,
  full_name text,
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
    coalesce(u.raw_user_meta_data ->> 'full_name', '') as full_name,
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

create or replace function public.mercurio_editar_usuario_web(
  p_user_id uuid,
  p_email text,
  p_nombre text default null,
  p_role text default null,
  p_access boolean default true,
  p_password text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_email text := lower(nullif(btrim(p_email), ''));
  v_nombre text := left(coalesce(nullif(btrim(p_nombre), ''), split_part(coalesce(v_email, ''), '@', 1)), 120);
  v_current_role text;
  v_current_email text;
  v_next_role text;
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para editar usuarios' using errcode = '42501';
  end if;

  select coalesce(raw_app_meta_data ->> 'mercurio_role', ''), email::text
    into v_current_role, v_current_email
  from auth.users
  where id = p_user_id;

  if not found then
    raise exception 'Usuario no encontrado' using errcode = 'P0002';
  end if;

  if v_current_role = 'admin' then
    raise exception 'Las cuentas de administrador están protegidas y no se pueden editar desde este panel' using errcode = '42501';
  end if;

  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'Ingresa un correo electrónico válido' using errcode = '22023';
  end if;

  if exists(select 1 from auth.users where lower(email) = v_email and id <> p_user_id) then
    raise exception 'Ya existe otro usuario con el correo %', v_email using errcode = '23505';
  end if;

  if p_password is not null and btrim(p_password) <> '' and length(p_password) < 8 then
    raise exception 'La nueva contraseña debe tener al menos 8 caracteres' using errcode = '22023';
  end if;

  if v_current_role = 'mensajero' then
    v_next_role := 'mensajero';
  else
    v_next_role := coalesce(nullif(btrim(p_role), ''), v_current_role, 'operador');
    if v_next_role not in ('admin','operador','facturacion','contabilidad','consulta') then
      raise exception 'Rol inválido para usuario administrativo' using errcode = '22023';
    end if;
  end if;

  update auth.users
  set
    email = v_email,
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', v_nombre),
    raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('mercurio_access', coalesce(p_access, false), 'mercurio_role', v_next_role),
    encrypted_password = case
      when p_password is not null and btrim(p_password) <> ''
        then extensions.crypt(p_password, extensions.gen_salt('bf'))
      else encrypted_password
    end,
    updated_at = now()
  where id = p_user_id;

  update auth.identities
  set
    identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', v_email),
    updated_at = now()
  where user_id = p_user_id
    and provider = 'email';

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (
    left(v_email, 20),
    v_actor,
    left('EDITAR USUARIO WEB: ' || v_next_role || ' (' || case when coalesce(p_access, false) then 'ACTIVO' else 'BLOQUEADO' end || ')', 70),
    current_timestamp
  );
end;
$$;

revoke all on function public.mercurio_editar_usuario_web(uuid, text, text, text, boolean, text) from public, anon;
grant execute on function public.mercurio_editar_usuario_web(uuid, text, text, text, boolean, text) to authenticated;

create or replace function public.mercurio_eliminar_usuario_web(
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_current_role text;
  v_current_email text;
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para eliminar usuarios' using errcode = '42501';
  end if;

  select coalesce(raw_app_meta_data ->> 'mercurio_role', ''), email::text
    into v_current_role, v_current_email
  from auth.users
  where id = p_user_id;

  if not found then
    raise exception 'Usuario no encontrado' using errcode = 'P0002';
  end if;

  if p_user_id = auth.uid() or v_current_role = 'admin' then
    raise exception 'No se puede eliminar una cuenta de administrador' using errcode = '42501';
  end if;

  delete from auth.users
  where id = p_user_id;

  insert into legacy.acciones (guia, usuario, accion, fecha)
  values (
    left(coalesce(v_current_email, p_user_id::text), 20),
    v_actor,
    left('ELIMINAR USUARIO WEB: ' || coalesce(v_current_role, 'sin rol'), 70),
    current_timestamp
  );
end;
$$;

revoke all on function public.mercurio_eliminar_usuario_web(uuid) from public, anon;
grant execute on function public.mercurio_eliminar_usuario_web(uuid) to authenticated;

notify pgrst, 'reload schema';
