-- 1. anon no necesita ningún acceso directo a las tablas de la aplicación.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema legacy from anon;
revoke all on all sequences in schema public from anon;
revoke all on all sequences in schema legacy from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema legacy revoke all on tables from anon;

-- 2. authenticated nunca necesita TRUNCATE, REFERENCES ni TRIGGER (RLS no aplica a TRUNCATE).
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke truncate, references, trigger on all tables in schema legacy from authenticated;

-- 3. Tablas que solo deben cambiar mediante las RPC (SECURITY DEFINER):
--    guías, historial, auditoría y cargues. Lectura directa permitida.
revoke insert, update, delete on legacy.principal from authenticated;
revoke insert, update, delete on legacy.gestion   from authenticated;
revoke insert, update, delete on legacy.acciones  from authenticated;
revoke insert, update, delete on legacy.cargue    from authenticated;

-- 4. Hora de Bogotá: las columnas legadas son timestamp/date sin zona,
--    y current_timestamp/current_date deben reflejar la fecha local.
alter database postgres set timezone to 'America/Bogota';
