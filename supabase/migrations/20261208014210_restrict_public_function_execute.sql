revoke all on function public.has_mercurio_access() from public, anon;
revoke all on function public.log_guide_status_change() from public, anon;
revoke all on function public.touch_updated_at() from public, anon;

grant execute on function public.has_mercurio_access() to authenticated;
grant execute on function public.log_guide_status_change() to authenticated;
grant execute on function public.touch_updated_at() to authenticated;
