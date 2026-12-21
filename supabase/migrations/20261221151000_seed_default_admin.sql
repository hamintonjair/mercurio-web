-- Usuario administrador por defecto para Mercurio Web (idempotente)
-- Correo: admin@jojama.com | Contraseña inicial: 12345678
do $$
declare
  v_admin_id uuid;
begin
  select id into v_admin_id
  from auth.users
  where lower(email) = 'admin@jojama.com'
  limit 1;

  if v_admin_id is null then
    v_admin_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_admin_id,
      'authenticated',
      'authenticated',
      'admin@jojama.com',
      extensions.crypt('12345678', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"],"mercurio_access":true,"mercurio_role":"admin"}'::jsonb,
      '{"full_name":"Administrador","email_verified":true}'::jsonb,
      now(),
      now(),
      '', '', '', ''
    );

    insert into auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      v_admin_id::text,
      v_admin_id,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@jojama.com', 'email_verified', true),
      'email',
      now(),
      now(),
      now()
    );
  else
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
          || '{"mercurio_access": true, "mercurio_role": "admin"}'::jsonb,
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
          || '{"full_name": "Administrador"}'::jsonb,
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = v_admin_id;
  end if;

  insert into public.profiles (id, full_name, email, role, active)
  values (v_admin_id, 'Administrador', 'admin@jojama.com', 'admin', true)
  on conflict (id) do update
  set full_name = excluded.full_name,
      email = excluded.email,
      role = 'admin',
      active = true,
      updated_at = now();
end $$;
