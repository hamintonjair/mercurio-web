CREATE OR REPLACE FUNCTION public.mercurio_crear_usuario_web(p_email text, p_password text, p_nombre text DEFAULT NULL::text, p_role text DEFAULT 'operador'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_email text := lower(nullif(btrim(p_email), ''));
  v_nombre text := left(coalesce(nullif(btrim(p_nombre), ''), split_part(coalesce(v_email, ''), '@', 1)), 120);
  v_user_id uuid;
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para crear usuarios' using errcode = '42501';
  end if;

  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'Ingresa un correo electrÃ³nico vÃ¡lido' using errcode = '22023';
  end if;

  if p_password is null or length(p_password) < 8 then
    raise exception 'La contraseÃ±a debe tener al menos 8 caracteres' using errcode = '22023';
  end if;

  if p_role is null or p_role not in ('admin','operador','facturacion','contabilidad','consulta') then
    raise exception 'Rol invÃ¡lido' using errcode = '22023';
  end if;

  if exists(select 1 from auth.users where lower(email) = v_email) then
    raise exception 'Ya existe un usuario con el correo %', v_email using errcode = '23505';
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
    jsonb_build_object('provider', 'email', 'providers', array['email'], 'mercurio_access', true, 'mercurio_role', p_role),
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
  values (left(v_email, 20), v_actor, left('CREAR USUARIO WEB: ' || p_role, 70), current_timestamp);

  return v_user_id;
end;
$function$
;

revoke all on function public.mercurio_crear_usuario_web(text, text, text, text) from public, anon;
grant execute on function public.mercurio_crear_usuario_web(text, text, text, text) to authenticated;

