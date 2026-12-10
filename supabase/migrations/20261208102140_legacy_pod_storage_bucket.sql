insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mercurio-pod',
  'mercurio-pod',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

drop policy if exists "Mercurio POD read" on storage.objects;
drop policy if exists "Mercurio POD insert" on storage.objects;
drop policy if exists "Mercurio POD update" on storage.objects;
drop policy if exists "Mercurio POD delete" on storage.objects;

create policy "Mercurio POD read" on storage.objects
  for select to authenticated
  using (bucket_id = 'mercurio-pod' and public.has_mercurio_access());

create policy "Mercurio POD insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'mercurio-pod' and public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']));

create policy "Mercurio POD update" on storage.objects
  for update to authenticated
  using (bucket_id = 'mercurio-pod' and public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']))
  with check (bucket_id = 'mercurio-pod' and public.has_mercurio_role(array['admin','operador','facturacion','contabilidad']));

create policy "Mercurio POD delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'mercurio-pod' and public.has_mercurio_role(array['admin','operador']));
