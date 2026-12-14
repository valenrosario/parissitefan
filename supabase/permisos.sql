-- ============================================================
--  Permisos de acceso a las tablas
--  Pegá esto en Supabase → SQL Editor → Run.
--  RLS decide QUÉ FILAS se ven; estos GRANT dan permiso sobre
--  la tabla en sí. Hacen falta los dos.
-- ============================================================

grant usage on schema public to anon, authenticated;

-- El sitio público solo lee
grant select on all tables in schema public to anon;

-- El panel, con sesión iniciada, lee y escribe
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Y que valga también para las tablas que se creen más adelante
alter default privileges in schema public
  grant select on tables to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
