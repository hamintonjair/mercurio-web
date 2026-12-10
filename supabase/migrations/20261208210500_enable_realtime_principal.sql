do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'legacy'
      and tablename = 'principal'
  ) then
    alter publication supabase_realtime add table legacy.principal;
  end if;
end;
$$;
