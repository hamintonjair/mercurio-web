create or replace function public.has_mercurio_role(p_roles text[])
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.has_mercurio_access()
    and coalesce((select auth.jwt() -> 'app_metadata' ->> 'mercurio_role'), '') = any(p_roles)
$$;

revoke all on function public.has_mercurio_role(text[]) from public, anon;
grant execute on function public.has_mercurio_role(text[]) to authenticated;

drop policy if exists "Admins can manage profiles" on public.profiles;
drop policy if exists "Users can read their own profile" on public.profiles;

create policy "Profiles read own or authorized" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.has_mercurio_access());

create policy "Admins insert profiles" on public.profiles
  for insert to authenticated
  with check (public.has_mercurio_role(array['admin']));

create policy "Admins update profiles" on public.profiles
  for update to authenticated
  using (public.has_mercurio_role(array['admin']))
  with check (public.has_mercurio_role(array['admin']));

create policy "Admins delete profiles" on public.profiles
  for delete to authenticated
  using (public.has_mercurio_role(array['admin']));

do $$
declare
  t text;
  admin_tables text[] := array[
    'tbl_usuarios_permisos','tbl_agencias','tbl_agencias_usuarios',
    'tbl_datos_empresa','tbl_variables','tbl_correo_automatico',
    'tbl_automaticos','tbl_motivos'
  ];
  billing_tables text[] := array[
    'tbl_facturas','tbl_facturas_detalle','tbl_nomina','tmp_nomina',
    'tbl_costos_fijos','tbl_clientes_precios','tbl_clientes_tarifas'
  ];
  ops_tables text[] := array[
    'tbl_clientes','mensajero','tbl_ordenes','tbl_ordenes_productos',
    'tbl_despacho','tbl_despacho_destinatarios','tbl_despacho_pistoleo',
    'tbl_cargue_planillado','documento_devolucion','retorno_fisicos',
    'destinatario_retorno','productos','tbl_telemercadeo','tbl_telemercadeo_acciones',
    'tbl_municipios','tbl_municipios_homologacion','tbl_zonas','zonificacion'
  ];
begin
  foreach t in array admin_tables loop
    execute format('drop policy if exists %I on legacy.%I', 'Mercurio access ' || t, t);
    execute format('create policy %I on legacy.%I for select to authenticated using (public.has_mercurio_access())', 'Read ' || t, t);
    execute format('create policy %I on legacy.%I for insert to authenticated with check (public.has_mercurio_role(array[''admin'']))', 'Admin insert ' || t, t);
    execute format('create policy %I on legacy.%I for update to authenticated using (public.has_mercurio_role(array[''admin''])) with check (public.has_mercurio_role(array[''admin'']))', 'Admin update ' || t, t);
    execute format('create policy %I on legacy.%I for delete to authenticated using (public.has_mercurio_role(array[''admin'']))', 'Admin delete ' || t, t);
  end loop;

  foreach t in array billing_tables loop
    execute format('drop policy if exists %I on legacy.%I', 'Mercurio access ' || t, t);
    execute format('create policy %I on legacy.%I for select to authenticated using (public.has_mercurio_access())', 'Read ' || t, t);
    execute format('create policy %I on legacy.%I for insert to authenticated with check (public.has_mercurio_role(array[''admin'',''facturacion'',''contabilidad'']))', 'Billing insert ' || t, t);
    execute format('create policy %I on legacy.%I for update to authenticated using (public.has_mercurio_role(array[''admin'',''facturacion'',''contabilidad''])) with check (public.has_mercurio_role(array[''admin'',''facturacion'',''contabilidad'']))', 'Billing update ' || t, t);
    execute format('create policy %I on legacy.%I for delete to authenticated using (public.has_mercurio_role(array[''admin'',''facturacion'',''contabilidad'']))', 'Billing delete ' || t, t);
  end loop;

  foreach t in array ops_tables loop
    execute format('drop policy if exists %I on legacy.%I', 'Mercurio access ' || t, t);
    execute format('create policy %I on legacy.%I for select to authenticated using (public.has_mercurio_access())', 'Read ' || t, t);
    execute format('create policy %I on legacy.%I for insert to authenticated with check (public.has_mercurio_role(array[''admin'',''operador'',''facturacion'',''contabilidad'']))', 'Ops insert ' || t, t);
    execute format('create policy %I on legacy.%I for update to authenticated using (public.has_mercurio_role(array[''admin'',''operador'',''facturacion'',''contabilidad''])) with check (public.has_mercurio_role(array[''admin'',''operador'',''facturacion'',''contabilidad'']))', 'Ops update ' || t, t);
    execute format('create policy %I on legacy.%I for delete to authenticated using (public.has_mercurio_role(array[''admin'',''operador'',''facturacion'',''contabilidad'']))', 'Ops delete ' || t, t);
  end loop;
end;
$$;
