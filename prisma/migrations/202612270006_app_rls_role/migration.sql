-- Create non-superuser application role so PostgreSQL RLS is strictly enforced at runtime
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'opscenter_app') THEN
    CREATE ROLE opscenter_app WITH LOGIN PASSWORD 'opscenter_app_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO opscenter_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO opscenter_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO opscenter_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO opscenter_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO opscenter_app;
