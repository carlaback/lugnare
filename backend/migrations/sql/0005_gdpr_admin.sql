-- Milstolpe 5: radering med crypto-shredding, påminnelser och statistik för admin.

------------------------------------------------------------------------------
-- Radering (GDPR art. 17)
------------------------------------------------------------------------------

-- Appen raderar användarens datanyckel först, i en egen transaktion, innan kontot
-- tas bort. Då går de krypterade fälten inte att läsa ens om resten av raderingen
-- skulle misslyckas (crypto-shredding, docs/DECISIONS.md D-038).
grant delete on app.user_keys to lugnare_app;

------------------------------------------------------------------------------
-- Påminnelser (frivilliga, avstängda som standard)
------------------------------------------------------------------------------

-- Ligger i auth eftersom utskicket behöver e-postadressen, som bara inloggningsrollen
-- når. Ingen rad betyder att påminnelser är avstängda. Mejlet innehåller aldrig
-- hälsoinnehåll, bara en neutral text (D-039).
create table auth.reminders (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  enabled      boolean not null default false,
  send_time    time not null default '09:00',
  last_sent_on date,
  updated_at   timestamptz not null default now()
);
create index reminders_enabled_idx on auth.reminders(send_time) where enabled;

grant select, insert, update, delete on auth.reminders to lugnare_auth;

alter table auth.reminders enable row level security;
alter table auth.reminders force row level security;
create policy reminders_auth_all on auth.reminders for all to lugnare_auth using (true) with check (true);

------------------------------------------------------------------------------
-- Aggregerad statistik för admin (D-040)
------------------------------------------------------------------------------

-- Läsrollen får se datum och nycklar, aldrig e-post, nycklar eller payload. Kolumnerna
-- med krypterat innehåll är inte med i någon grant, så en fråga mot dem nekas av
-- databasen. Statistiken räknas ihop i API:t och små grupper döljs.
grant usage on schema auth to lugnare_readonly;
grant select (id, role, created_at, last_login_at) on auth.users to lugnare_readonly;
grant select (id, user_id, kind, action, created_at) on app.consents to lugnare_readonly;
grant select (user_id, onboarded_at, program_started_at) on app.profiles to lugnare_readonly;
grant select (user_id, instrument, context, taken_at) on app.assessments to lugnare_readonly;
grant select (user_id, created_at) on app.journal_entries to lugnare_readonly;
grant select (user_id, lesson_key, completed_at) on app.lesson_progress to lugnare_readonly;
grant select (user_id, task_key, done_at) on app.task_progress to lugnare_readonly;
grant select (user_id, exercise_key, created_at) on app.exercise_logs to lugnare_readonly;
grant select (user_id, exercise_key, created_at) on app.exercise_entries to lugnare_readonly;
grant select (user_id, enabled) on auth.reminders to lugnare_readonly;

create policy users_readonly on auth.users for select to lugnare_readonly using (true);
create policy consents_readonly on app.consents for select to lugnare_readonly using (true);
create policy profiles_readonly on app.profiles for select to lugnare_readonly using (true);
create policy assessments_readonly on app.assessments for select to lugnare_readonly using (true);
create policy journal_entries_readonly on app.journal_entries for select to lugnare_readonly using (true);
create policy lesson_progress_readonly on app.lesson_progress for select to lugnare_readonly using (true);
create policy task_progress_readonly on app.task_progress for select to lugnare_readonly using (true);
create policy exercise_logs_readonly on app.exercise_logs for select to lugnare_readonly using (true);
create policy exercise_entries_readonly on app.exercise_entries for select to lugnare_readonly using (true);
create policy reminders_readonly on auth.reminders for select to lugnare_readonly using (true);
