-- 0001 Grund: scheman, roller, inloggning, samtycken och revisionslogg.
--
-- Säkerhetsmodell (docs/DECISIONS.md D-005 och D-018):
--   lugnare_migrator  äger alla objekt och kör migrationer.
--   lugnare_auth      inloggningskoden. Når bara schemat auth.
--   lugnare_app       resten av API:t. Når schemat app, alltid genom RLS,
--                     och några kolumner i auth.users (bara sin egen rad).
--   lugnare_readonly  revisionslogg och, senare, aggregerad statistik. Aldrig hälsodata.
--
-- Ändra aldrig en körd migration. Lägg till en ny.

create extension if not exists citext;

create schema auth;
create schema app;
grant usage on schema auth to lugnare_auth, lugnare_app;
grant usage on schema app to lugnare_app, lugnare_readonly;

-- Inloggad användare för RLS. Sätts per transaktion av lugnare_api/db.py
-- med set_config('app.user_id', <uuid>, true).
create function app.current_user_id() returns uuid
  language sql stable
  as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;
revoke all on function app.current_user_id() from public;
grant execute on function app.current_user_id() to lugnare_app;

------------------------------------------------------------------------------
-- auth
------------------------------------------------------------------------------

create table auth.users (
  id            uuid primary key default gen_random_uuid(),
  email         citext not null unique check (length(email) <= 254),
  role          text not null default 'user' check (role in ('user', 'admin')),
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

-- Bara en hash av sessionstoken lagras. Den som läser tabellen kan inte logga in.
-- Ingen IP-adress eller user agent sparas (dataminimering).
create table auth.sessions (
  id           uuid primary key default gen_random_uuid(),
  token_hash   bytea not null unique,
  user_id      uuid not null references auth.users(id) on delete cascade,
  auth_method  text not null check (auth_method in ('magic_link', 'passkey')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null
);
create index sessions_user_id_idx on auth.sessions(user_id);
create index sessions_expires_at_idx on auth.sessions(expires_at);

-- Magiska länkar: engångs, kort giltighet, bara hash lagras.
create table auth.magic_links (
  id         uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  email      citext not null check (length(email) <= 254),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);
create index magic_links_expires_at_idx on auth.magic_links(expires_at);

create table auth.passkeys (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  credential_id bytea not null unique,
  public_key    bytea not null,
  sign_count    bigint not null default 0,
  transports    text[] not null default '{}',
  device_type   text not null,
  backed_up     boolean not null,
  name          text check (length(name) <= 64),
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz
);
create index passkeys_user_id_idx on auth.passkeys(user_id);

-- WebAuthn-utmaningar: engångs, 5 minuter.
create table auth.webauthn_challenges (
  id         uuid primary key default gen_random_uuid(),
  challenge  bytea not null,
  purpose    text not null check (purpose in ('register', 'authenticate')),
  user_id    uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index webauthn_challenges_expires_at_idx on auth.webauthn_challenges(expires_at);

-- Rate limiting med fasta tidsfönster. key är aldrig klartext-e-post (HMAC).
create table auth.rate_limits (
  key          text not null check (length(key) <= 128),
  window_start timestamptz not null,
  count        integer not null,
  primary key (key, window_start)
);

grant select, insert, update, delete on all tables in schema auth to lugnare_auth;

-- Appens roll får läsa sin egen rad i users, inget annat i auth.
grant select (id, email, role, created_at) on auth.users to lugnare_app;

alter table auth.users enable row level security;
alter table auth.users force row level security;
create policy users_auth_all on auth.users for all to lugnare_auth using (true) with check (true);
create policy users_app_self on auth.users for select to lugnare_app using (id = app.current_user_id());

------------------------------------------------------------------------------
-- app: samtycken
------------------------------------------------------------------------------

-- Append-only. Ett återkallat samtycke är en ny rad med action = 'revoked'.
-- Gällande status är den senaste raden per kind.
create table app.consents (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  kind         text not null check (kind in ('age_18', 'health_data_art9')),
  action       text not null check (action in ('granted', 'revoked')),
  text_version text not null check (length(text_version) <= 32),
  created_at   timestamptz not null default now()
);
create index consents_user_kind_idx on app.consents(user_id, kind, created_at desc);

grant select, insert on app.consents to lugnare_app;

alter table app.consents enable row level security;
alter table app.consents force row level security;
create policy consents_owner on app.consents for all to lugnare_app
  using (user_id = app.current_user_id())
  with check (user_id = app.current_user_id());

------------------------------------------------------------------------------
-- app: revisionslogg för säkerhetshändelser
------------------------------------------------------------------------------

-- Innehåller aldrig hälsodata eller e-post. actor är ett pseudonymt id (HMAC av
-- användar-id). Appens roller får bara skriva, aldrig läsa, ändra eller radera.
create table app.audit_log (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  action text not null check (length(action) <= 64),
  actor  text check (length(actor) <= 64),
  meta   jsonb not null default '{}'::jsonb check (pg_column_size(meta) <= 2048)
);
create index audit_log_at_idx on app.audit_log(at);

grant insert on app.audit_log to lugnare_app, lugnare_auth;
grant usage on schema app to lugnare_auth;
grant select on app.audit_log to lugnare_readonly;
