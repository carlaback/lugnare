#!/bin/sh
# Skapar databaser och roller i den lokala utvecklingsmiljön (Docker Compose).
# I staging och produktion skapas rollerna av driften, se docs/RUNBOOK.md.
# Appen ansluter aldrig som superuser.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
create role lugnare_migrator login password '${MIGRATOR_DB_PASSWORD}' nosuperuser nocreaterole nocreatedb nobypassrls;
create role lugnare_app      login password '${APP_DB_PASSWORD}'      nosuperuser nocreaterole nocreatedb nobypassrls;
create role lugnare_auth     login password '${AUTH_DB_PASSWORD}'     nosuperuser nocreaterole nocreatedb nobypassrls;
create role lugnare_readonly login password '${READONLY_DB_PASSWORD}' nosuperuser nocreaterole nocreatedb nobypassrls;
SQL

for db in lugnare lugnare_test; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
create database ${db} owner lugnare_migrator;
revoke all on database ${db} from public;
grant connect on database ${db} to lugnare_app, lugnare_auth, lugnare_readonly;
SQL
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "${db}" <<SQL
alter schema public owner to lugnare_migrator;
revoke all on schema public from public;
SQL
done
