revoke execute on function public.mercurio_dashboard_legado() from anon;
revoke execute on function public.mercurio_dashboard_legado() from public;
grant execute on function public.mercurio_dashboard_legado() to authenticated;
