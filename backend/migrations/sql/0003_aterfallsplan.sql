-- Milstolpe 3: återfallsplanen ("Din plan framåt").
-- payload är krypterad med användarens datanyckel: {signs, tools, actions}.

create table app.relapse_plans (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  payload    bytea not null check (length(payload) <= 16384),
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on app.relapse_plans to lugnare_app;

alter table app.relapse_plans enable row level security;
alter table app.relapse_plans force row level security;
create policy relapse_plans_owner on app.relapse_plans for all to lugnare_app
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id());
