-- Milstolpe 4: övningarnas sparade poster, orostid och varningen före oroexponering.

-- Orostiden är en tid på dagen, inte hälsodata.
alter table app.settings add column worry_time time not null default '18:00';
-- När användaren läste och bekräftade varningen före skriven oroexponering (SR-005).
alter table app.settings add column exposure_warning_ack_at timestamptz;

-- Problemlösning, osäkerhetsexperiment och oroexponering. payload är krypterad.
create table app.exercise_entries (
  id           uuid primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  exercise_key text not null check (exercise_key in ('problem', 'osakerhet', 'exponering')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  payload      bytea not null check (length(payload) <= 16384)
);
create index exercise_entries_user_key_idx on app.exercise_entries(user_id, exercise_key, created_at desc);

grant select, insert, update, delete on app.exercise_entries to lugnare_app;

alter table app.exercise_entries enable row level security;
alter table app.exercise_entries force row level security;
create policy exercise_entries_owner on app.exercise_entries for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());
