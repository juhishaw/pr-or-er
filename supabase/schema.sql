-- PR or ER: optional online layer. Paste into the Supabase SQL editor and run once.
-- Players are anonymous, so scores are on the honour system: anyone who reads the public key can
-- post a fake one. The checks below only keep the data tidy. Add auth and server checks before
-- giving out real prizes.

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  player text not null check (player ~ '^[a-z0-9]{6,12}$'),
  name text not null check (char_length(name) between 1 and 14),
  bar text not null check (bar ~ '^[a-z0-9]{1,20}$'),
  day date,                       -- set only for the daily challenge (IST date)
  team text check (char_length(team) between 2 and 24),
  weight integer not null check (weight between 1 and 600),
  volume integer not null check (volume between 0 and 20000),
  look jsonb not null default '{}' check (pg_column_size(look) < 400),
  created_at timestamptz not null default now()
);

create index if not exists scores_board on public.scores (bar, weight desc);
create index if not exists scores_daily on public.scores (day, weight desc) where day is not null;
create index if not exists scores_team on public.scores (team, created_at) where team is not null;

alter table public.scores enable row level security;

drop policy if exists "read scores" on public.scores;
create policy "read scores" on public.scores for select to anon using (true);

drop policy if exists "add scores" on public.scores;
create policy "add scores" on public.scores for insert to anon
  with check (day is null or day between (now() at time zone 'Asia/Kolkata')::date - 1 and (now() at time zone 'Asia/Kolkata')::date);

-- No update or delete policy, so nobody can change a score after posting it.
revoke all on public.scores from anon;
grant select on public.scores to anon;
grant insert (player, name, bar, day, team, weight, volume, look) on public.scores to anon;

-- Best score per player per bar.
create or replace view public.best_scores with (security_invoker = true) as
  select distinct on (bar, player) bar, player, name, look, team, weight, created_at
  from public.scores order by bar, player, weight desc, created_at;

-- Best score per player per daily challenge.
create or replace view public.daily_scores with (security_invoker = true) as
  select distinct on (day, player) day, player, name, look, weight
  from public.scores where day is not null order by day, player, weight desc, created_at;

-- Kilos per team, per bar, per weekend. `weekend` is the Saturday (IST), or null on weekdays.
create or replace view public.team_totals with (security_invoker = true) as
  with rows as (
    select team, bar, volume, (created_at at time zone 'Asia/Kolkata')::date as d
    from public.scores where team is not null
  )
  select team, bar,
    case extract(isodow from d) when 6 then d when 7 then d - 1 end as weekend,
    sum(volume)::integer as volume
  from rows group by 1, 2, 3;

grant select on public.best_scores, public.daily_scores, public.team_totals to anon;
