-- Milstolpe 2: nycklar, profil, inställningar, skattningar, dagbok, programframsteg och utkast.
--
-- Kolumner som heter payload är krypterade med användarens datanyckel (DEK) i appen,
-- med AES-256-GCM (docs/DECISIONS.md D-027). Databasen ser bara chiffertext.
-- Klartext finns bara för det som logiken behöver utan att dekryptera: datum,
-- instrument och status.
--
-- Alla tabeller har RLS med FORCE, så att varken appens roll eller ägarrollen ser
-- andra användares rader.

------------------------------------------------------------------------------
-- Nycklar
------------------------------------------------------------------------------

-- Användarens DEK, wrappad av huvudnyckeln i KMS. Raden raderas när kontot raderas,
-- och då går ingen av användarens krypterade data att läsa (crypto-shredding).
create table app.user_keys (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  kek_id      text not null check (length(kek_id) <= 200),
  wrapped_dek bytea not null check (length(wrapped_dek) <= 1024),
  created_at  timestamptz not null default now()
);

------------------------------------------------------------------------------
-- Profil och inställningar
------------------------------------------------------------------------------

-- payload: {name, themes, goal}. Teman är krypterade eftersom valet säger något om hälsan.
create table app.profiles (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  payload            bytea check (length(payload) <= 8192),
  onboarded_at       timestamptz,
  program_started_at timestamptz,
  updated_at         timestamptz not null default now()
);

-- Läsbarhet och "Bara en sak idag". Inte hälsodata.
create table app.settings (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  text_size      smallint not null default 0 check (text_size between 0 and 2),
  reduced_motion boolean not null default false,
  high_contrast  boolean not null default false,
  one_thing_mode text not null default 'auto' check (one_thing_mode in ('auto', 'on', 'off')),
  intro_hidden   boolean not null default false,
  updated_at     timestamptz not null default now()
);

------------------------------------------------------------------------------
-- Skattningar
------------------------------------------------------------------------------

-- payload: {answers: [...], function: 0–3 | null}. Poängen räknas fram ur svaren.
create table app.assessments (
  id         uuid primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  instrument text not null check (instrument in ('gad7', 'phq9')),
  context    text not null check (context in ('onboarding', 'weekly', 'followup')),
  taken_at   timestamptz not null default now(),
  payload    bytea not null check (length(payload) <= 4096)
);
create index assessments_user_instrument_idx on app.assessments(user_id, instrument, taken_at desc);

------------------------------------------------------------------------------
-- Dagbok
------------------------------------------------------------------------------

-- payload: {intensity: 0–10, topic, kind: practical | hypothetical | null, action}.
create table app.journal_entries (
  id         uuid primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  postponed  boolean not null default false,
  payload    bytea not null check (length(payload) <= 8192)
);
create index journal_entries_user_created_idx on app.journal_entries(user_id, created_at desc);

------------------------------------------------------------------------------
-- Program
------------------------------------------------------------------------------

create table app.lesson_progress (
  user_id         uuid not null references auth.users(id) on delete cascade,
  lesson_key      text not null check (length(lesson_key) <= 64),
  position        smallint not null default 0 check (position between 0 and 100),
  completed_at    timestamptz,
  content_version text not null check (length(content_version) <= 32),
  updated_at      timestamptz not null default now(),
  primary key (user_id, lesson_key)
);

create table app.task_progress (
  user_id  uuid not null references auth.users(id) on delete cascade,
  task_key text not null check (length(task_key) <= 64),
  done_at  timestamptz not null default now(),
  primary key (user_id, task_key)
);

create table app.exercise_logs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  exercise_key text not null check (length(exercise_key) <= 64),
  created_at   timestamptz not null default now(),
  duration_s   integer not null check (duration_s between 0 and 86400)
);
create index exercise_logs_user_created_idx on app.exercise_logs(user_id, created_at desc);

------------------------------------------------------------------------------
-- Utkast: påbörjade formulär (docs/DECISIONS.md D-030)
------------------------------------------------------------------------------

create table app.drafts (
  user_id    uuid not null references auth.users(id) on delete cascade,
  key        text not null check (key ~ '^[a-z0-9_.-]{1,64}$'),
  payload    bytea not null check (length(payload) <= 16384),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

------------------------------------------------------------------------------
-- Behörigheter och RLS
------------------------------------------------------------------------------

grant select, insert on app.user_keys to lugnare_app;
grant select, insert, update on app.profiles, app.settings to lugnare_app;
grant select, insert on app.assessments to lugnare_app;
grant select, insert, update, delete on app.journal_entries, app.lesson_progress,
  app.task_progress, app.drafts to lugnare_app;
grant select, insert on app.exercise_logs to lugnare_app;

alter table app.user_keys enable row level security;
alter table app.user_keys force row level security;
create policy user_keys_owner on app.user_keys for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.profiles enable row level security;
alter table app.profiles force row level security;
create policy profiles_owner on app.profiles for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.settings enable row level security;
alter table app.settings force row level security;
create policy settings_owner on app.settings for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.assessments enable row level security;
alter table app.assessments force row level security;
create policy assessments_owner on app.assessments for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.journal_entries enable row level security;
alter table app.journal_entries force row level security;
create policy journal_entries_owner on app.journal_entries for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.lesson_progress enable row level security;
alter table app.lesson_progress force row level security;
create policy lesson_progress_owner on app.lesson_progress for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.task_progress enable row level security;
alter table app.task_progress force row level security;
create policy task_progress_owner on app.task_progress for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.exercise_logs enable row level security;
alter table app.exercise_logs force row level security;
create policy exercise_logs_owner on app.exercise_logs for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());

alter table app.drafts enable row level security;
alter table app.drafts force row level security;
create policy drafts_owner on app.drafts for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());
