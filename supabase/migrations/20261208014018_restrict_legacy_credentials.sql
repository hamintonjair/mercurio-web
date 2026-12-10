revoke all on table legacy."tbl_usuarios", legacy."usuarios" from public, anon, authenticated;
grant select ("codigo", "usuario", "tipo", "estado") on legacy."tbl_usuarios" to authenticated;
grant select on legacy.web_users to authenticated;
