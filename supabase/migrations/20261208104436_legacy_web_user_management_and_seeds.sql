CREATE OR REPLACE FUNCTION public.mercurio_listar_usuarios_web()
 RETURNS TABLE(id uuid, email text, mercurio_access boolean, mercurio_role text, email_confirmed boolean, last_sign_in_at timestamp with time zone, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    u.email_confirmed_at is not null as email_confirmed,
    u.last_sign_in_at,
    u.created_at
  from auth.users u
  order by u.created_at asc;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.mercurio_actualizar_acceso_usuario(p_user_id uuid, p_access boolean, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_usuario text := left(coalesce(auth.jwt() ->> 'email', auth.uid()::text, 'SIN ESPECIFICAR'), 70);
  v_target_email text;
begin
  if not public.has_mercurio_role(array['admin']) then
    raise exception 'Requiere rol administrador para modificar accesos' using errcode = '42501';
  end if;

  if p_role is null or p_role not in ('admin','operador','facturacion','contabilidad','consulta') then
    raise exception 'Rol invÃ¡lido: use admin, operador, facturacion, contabilidad o consulta' using errcode = '22023';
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
$function$
;

revoke all on function public.mercurio_listar_usuarios_web() from public, anon;
grant execute on function public.mercurio_listar_usuarios_web() to authenticated;
revoke all on function public.mercurio_actualizar_acceso_usuario(uuid, boolean, text) from public, anon;
grant execute on function public.mercurio_actualizar_acceso_usuario(uuid, boolean, text) to authenticated;

