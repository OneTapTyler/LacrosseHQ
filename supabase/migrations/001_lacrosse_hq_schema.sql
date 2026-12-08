-- Lacrosse HQ: leagues, teams, rosters, schedule, game sheet and stats.
-- Same structure as Diamond HQ, with the softball book replaced by a lacrosse game sheet.

-- ---------- Admins and helpers ----------
create table public.site_admins (email text primary key check (email = lower(email)));
alter table public.site_admins enable row level security;
insert into public.site_admins (email) values ('tylerbryan215@gmail.com');

create or replace function public.is_site_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_admins a where a.email = lower(coalesce((select auth.jwt()) ->> 'email', '')));
$$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- Leagues ----------
create table public.leagues (
  id bigint generated always as identity primary key,
  name text not null,
  slug text unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  kind text not null default 'league' check (kind in ('league', 'tournament', 'pickup')),
  format text not null default 'box' check (format in ('box', 'field')),
  primary_color text default '#0b1f4d',
  accent_color text default '#d7263d',
  logo_url text,
  tagline text,
  city text not null,
  state text not null,
  zip text not null,
  latitude double precision not null,
  longitude double precision not null,
  game_nights text,
  play_day text,
  play_days jsonb not null default '[]'::jsonb,
  division text default 'Men''s Box',
  divisions text[] not null default '{}',
  description text,
  contact_email text,
  facebook_url text,
  fields jsonb not null default '[]'::jsonb,
  news text,
  rules text,
  theme text not null default 'classic' check (theme in ('classic', 'night', 'scoreboard', 'paper')),
  starts_on date,
  status text not null default 'active' check (status in ('active', 'pending', 'archived')),
  sanctioned_by text check (sanctioned_by in ('USA Lacrosse', 'NLL', 'Other')),
  is_demo boolean not null default false,
  demo_seed boolean not null default false,
  created_by uuid references auth.users (id) default auth.uid(),
  commissioner_id uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz default now()
);
create index leagues_created_by_idx on public.leagues (created_by);
create index leagues_commissioner_idx on public.leagues (commissioner_id);
alter table public.leagues enable row level security;

create or replace function public.can_run_league(lid bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_site_admin() or exists (
    select 1 from public.leagues l where l.id = lid and l.commissioner_id = (select auth.uid()));
$$;

create policy "Leagues are public" on public.leagues for select to anon, authenticated using (true);
create policy "Signed-in users add leagues" on public.leagues for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Owners edit their league" on public.leagues for update to authenticated using (created_by = (select auth.uid()));
create policy "Commissioner edits league" on public.leagues for update using (commissioner_id = (select auth.uid()));
create policy "Site admins edit leagues" on public.leagues for update using (public.is_site_admin());
grant select on public.leagues to anon, authenticated;
grant insert, update on public.leagues to authenticated;

create or replace function public.guard_commissioner() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.commissioner_id is distinct from old.commissioner_id and not public.is_site_admin() then
    raise exception 'Only a Lacrosse HQ admin can change the commissioner';
  end if;
  return new;
end $$;
create trigger leagues_guard_commissioner before update on public.leagues for each row execute function public.guard_commissioner();

-- ---------- Profiles and members ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  first_name text, nickname text, last_name text,
  position text,
  shoots text check (shoots in ('L', 'R')),
  hometown text,
  jersey_number text,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "Profiles are public" on public.profiles for select to anon, authenticated using (true);
create policy "Users create own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Users edit own profile" on public.profiles for update to authenticated using (id = (select auth.uid()));
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

create table public.league_members (
  league_id bigint references public.leagues (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade default auth.uid(),
  role text not null default 'player',
  joined_at timestamptz default now(),
  primary key (league_id, user_id)
);
create index league_members_user_idx on public.league_members (user_id);
alter table public.league_members enable row level security;
create policy "Members are public" on public.league_members for select to anon, authenticated using (true);
create policy "Players with a profile join as themselves" on public.league_members for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = (select auth.uid())));
create policy "Players leave as themselves" on public.league_members for delete to authenticated using (user_id = (select auth.uid()));
grant select on public.league_members to anon, authenticated;
grant insert, delete on public.league_members to authenticated;

-- Season totals per player per league (for signed-up players)
create table public.player_stats (
  id bigint generated always as identity primary key,
  league_id bigint not null references public.leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  season text not null default extract(year from now())::text,
  games int not null default 0,
  goals int not null default 0, assists int not null default 0, shots int not null default 0,
  ground_balls int not null default 0, caused_turnovers int not null default 0, turnovers int not null default 0,
  faceoffs_won int not null default 0, faceoffs_taken int not null default 0,
  penalty_minutes int not null default 0, saves int not null default 0, goals_against int not null default 0,
  updated_at timestamptz default now(),
  unique (league_id, user_id, season)
);
create index player_stats_user_idx on public.player_stats (user_id);
alter table public.player_stats enable row level security;
create policy "Stats are public" on public.player_stats for select to anon, authenticated using (true);
grant select on public.player_stats to anon, authenticated;

-- ---------- Search ----------
create function public.search_leagues(lat double precision default null, lng double precision default null, max_miles double precision default 25,
  q text default null, kinds text[] default null, sanction text default null)
returns table(id bigint, slug text, primary_color text, name text, kind text, starts_on date, city text, state text, zip text, game_nights text,
  division text, description text, miles double precision, members bigint, sanctioned_by text, format text)
language sql stable set search_path to '' as $function$
  select * from (
    select l.id, l.slug, l.primary_color, l.name, l.kind, l.starts_on, l.city, l.state, l.zip, l.game_nights, l.division, l.description,
      case when lat is null or lng is null then null else
        3958.8 * 2 * asin(sqrt(
          power(sin(radians(l.latitude - lat) / 2), 2) +
          cos(radians(lat)) * cos(radians(l.latitude)) * power(sin(radians(l.longitude - lng) / 2), 2)
        )) end as miles,
      (select count(*) from public.league_members m where m.league_id = l.id) as members,
      l.sanctioned_by, l.format
    from public.leagues l
    where l.status = 'active'
      and (q is null or q = '' or l.name ilike '%' || q || '%' or l.city ilike '%' || q || '%')
      and (kinds is null or cardinality(kinds) = 0 or l.kind = any (kinds))
      and (sanction is null or sanction = '' or l.sanctioned_by = sanction)
  ) t
  where t.miles is null or t.miles <= max_miles
  order by t.miles nulls last, t.name
  limit 50;
$function$;
grant execute on function public.search_leagues(double precision, double precision, double precision, text, text[], text) to anon, authenticated;

-- ---------- Team pages (clubs), teams, games, rosters ----------
create table public.clubs (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 60),
  logo_url text,
  color text check (color ~* '^#[0-9a-f]{6}$'),
  hometown text check (char_length(hometown) <= 60),
  bio text check (char_length(bio) <= 1000),
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
alter table public.clubs enable row level security;

create table public.league_teams (
  id bigint generated always as identity primary key,
  league_id bigint not null references public.leagues (id) on delete cascade,
  club_id bigint references public.clubs on delete set null,
  name text not null,
  division text,
  color text,
  wins int not null default 0,
  losses int not null default 0,
  ties int not null default 0,
  goals_for int not null default 0,
  goals_against int not null default 0,
  retired_at timestamptz,
  created_at timestamptz default now()
);
create index league_teams_league_idx on public.league_teams (league_id);
create index league_teams_club_id_idx on public.league_teams (club_id);

create table public.league_games (
  id bigint generated always as identity primary key,
  league_id bigint not null references public.leagues (id) on delete cascade,
  game_date date not null,
  game_time text,
  field text,
  home_team_id bigint not null references public.league_teams (id) on delete cascade,
  away_team_id bigint not null references public.league_teams (id) on delete cascade,
  home_score int,
  away_score int,
  note text,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'final')),
  period smallint not null default 1 check (period between 1 and 12),
  live_updated_at timestamptz,
  demo_seed boolean not null default false
);
create index league_games_league_idx on public.league_games (league_id, game_date);
create index league_games_home_idx on public.league_games (home_team_id);
create index league_games_away_idx on public.league_games (away_team_id);
create index league_games_live_idx on public.league_games (league_id) where status = 'live';

create table public.roster_players (
  id bigint generated always as identity primary key,
  league_id bigint not null references public.leagues (id) on delete cascade,
  team_id bigint references public.league_teams (id) on delete set null,
  profile_id uuid references public.profiles (id) on delete set null,
  person_id uuid,
  name text not null,
  number text,
  position text,
  season text not null default '2026',
  goals int not null default 0, assists int not null default 0, shots int not null default 0,
  ground_balls int not null default 0, caused_turnovers int not null default 0, turnovers int not null default 0,
  faceoffs_won int not null default 0, faceoffs_taken int not null default 0,
  penalty_minutes int not null default 0, saves int not null default 0, goals_against int not null default 0,
  expires_at timestamptz,
  demo_seed boolean not null default false
);
create index roster_players_league_idx on public.roster_players (league_id);
create index roster_players_team_idx on public.roster_players (team_id);
create index roster_players_profile_idx on public.roster_players (profile_id) where profile_id is not null;
create index roster_players_person_id_idx on public.roster_players (person_id) where person_id is not null;
create index roster_players_expires_idx on public.roster_players (expires_at) where expires_at is not null;

alter table public.league_teams enable row level security;
alter table public.league_games enable row level security;
alter table public.roster_players enable row level security;

-- Team managers, at most three per team
create table public.team_managers (
  team_id bigint not null references public.league_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_managers_user_idx on public.team_managers (user_id);
alter table public.team_managers enable row level security;

create or replace function public.limit_team_managers() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.team_managers where team_id = new.team_id) >= 3 then
    raise exception 'A team can have at most 3 managers';
  end if;
  return new;
end $$;
create trigger team_managers_limit before insert on public.team_managers for each row execute function public.limit_team_managers();

create or replace function public.team_league(tid bigint) returns bigint
language sql stable security definer set search_path = '' as $$ select league_id from public.league_teams where id = tid $$;

create or replace function public.is_team_manager(tid bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_managers m where m.team_id = tid and m.user_id = (select auth.uid()));
$$;

create policy "Managers are public" on public.team_managers for select using (true);
create policy "Commissioner sets managers" on public.team_managers for insert with check (public.can_run_league(public.team_league(team_id)));
create policy "Commissioner removes managers" on public.team_managers for delete using (public.can_run_league(public.team_league(team_id)));

-- Day passes to keep a team's game sheet
create table public.book_passes (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.league_teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  pass_date date not null default (now() at time zone 'America/New_York')::date,
  granted_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (team_id, user_id, pass_date)
);
create index book_passes_user_idx on public.book_passes (user_id, pass_date);
alter table public.book_passes enable row level security;
create policy "Passes visible to the team's staff" on public.book_passes for select
  using (user_id = (select auth.uid()) or public.is_team_manager(team_id) or public.can_run_league(public.team_league(team_id)));
create policy "Managers grant passes" on public.book_passes for insert
  with check ((public.is_team_manager(team_id) or public.can_run_league(public.team_league(team_id))) and granted_by = (select auth.uid()));
create policy "Managers revoke passes" on public.book_passes for delete
  using (public.is_team_manager(team_id) or public.can_run_league(public.team_league(team_id)));

create or replace function public.can_keep_book(tid bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_team_manager(tid)
      or public.can_run_league(public.team_league(tid))
      or exists (select 1 from public.book_passes p where p.team_id = tid and p.user_id = (select auth.uid())
                 and p.pass_date = (now() at time zone 'America/New_York')::date);
$$;

create or replace function public.find_user_by_email(e text) returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select u.id, p.display_name from auth.users u left join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(e))
    and (public.is_site_admin()
         or exists (select 1 from public.leagues l where l.commissioner_id = (select auth.uid()))
         or exists (select 1 from public.team_managers m where m.user_id = (select auth.uid())))
  limit 1;
$$;

create policy "League teams are public" on public.league_teams for select to anon, authenticated using (true);
create policy "League games are public" on public.league_games for select to anon, authenticated using (true);
create policy "Rosters are public" on public.roster_players for select to anon, authenticated using (true);
create policy "Commissioner manages teams" on public.league_teams for all using (public.can_run_league(league_id)) with check (public.can_run_league(league_id));
create policy "Commissioner manages games" on public.league_games for all using (public.can_run_league(league_id)) with check (public.can_run_league(league_id));
create policy "Commissioner manages rosters" on public.roster_players for all using (public.can_run_league(league_id)) with check (public.can_run_league(league_id));
create policy "Sheet keepers update their game" on public.league_games for update
  using (public.can_keep_book(home_team_id) or public.can_keep_book(away_team_id))
  with check (public.can_keep_book(home_team_id) or public.can_keep_book(away_team_id));
grant select on public.league_teams, public.league_games, public.roster_players to anon, authenticated;
grant insert, update, delete on public.league_teams, public.league_games, public.roster_players to authenticated;

-- ---------- Game sheet ----------
-- One row per event (goal, shot, save, ground ball, faceoff, penalty...). The home and away
-- teams each keep their own sheet; the home sheet is official, the away one counts if home kept none.
create table public.game_events (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.league_games(id) on delete cascade,
  book_side text not null check (book_side in ('home', 'away')),
  period smallint not null check (period between 1 and 12),
  team_side text not null check (team_side in ('home', 'away')),
  kind text not null check (kind in ('goal', 'shot', 'save', 'ground_ball', 'caused_turnover', 'turnover', 'faceoff', 'penalty')),
  player_id bigint references public.roster_players(id) on delete set null,
  assist_id bigint references public.roster_players(id) on delete set null,
  other_id bigint references public.roster_players(id) on delete set null,
  minutes smallint check (minutes between 0 and 10),
  note text check (char_length(note) <= 80),
  entered_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
comment on column public.game_events.other_id is 'Goal: goalie scored on. Save: the goalie (player_id is the shooter). Faceoff: the player who lost it.';
create index game_events_game_idx on public.game_events (game_id, book_side, id);
create index game_events_player_idx on public.game_events (player_id);
create index game_events_assist_idx on public.game_events (assist_id);
create index game_events_other_idx on public.game_events (other_id);
alter table public.game_events enable row level security;

create or replace function public.game_side_team(gid bigint, side text) returns bigint
language sql stable security definer set search_path = '' as $$
  select case when side = 'home' then home_team_id else away_team_id end from public.league_games where id = gid;
$$;
create or replace function public.game_open(gid bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select status <> 'final' from public.league_games where id = gid;
$$;

create policy "Game sheets are public" on public.game_events for select using (true);
create policy "Sheet keepers add" on public.game_events for insert
  with check (public.game_open(game_id) and public.can_keep_book(public.game_side_team(game_id, book_side)));
create policy "Sheet keepers fix" on public.game_events for update
  using (public.game_open(game_id) and public.can_keep_book(public.game_side_team(game_id, book_side)))
  with check (public.game_open(game_id) and public.can_keep_book(public.game_side_team(game_id, book_side)));
create policy "Sheet keepers remove" on public.game_events for delete
  using (public.game_open(game_id) and public.can_keep_book(public.game_side_team(game_id, book_side)));
grant select on public.game_events to anon, authenticated;
grant select, insert, update, delete on public.game_events to authenticated;

-- Who dressed for a game (drives attendance)
create table public.game_rosters (
  game_id bigint not null references public.league_games(id) on delete cascade,
  team_id bigint not null references public.league_teams(id) on delete cascade,
  player_id bigint not null references public.roster_players(id) on delete cascade,
  primary key (game_id, team_id, player_id)
);
create index game_rosters_player_idx on public.game_rosters (player_id);
create index game_rosters_team_idx on public.game_rosters (team_id);
alter table public.game_rosters enable row level security;
create policy "Game rosters are public" on public.game_rosters for select using (true);
create policy "Sheet keepers set who dressed" on public.game_rosters for all
  using (public.can_keep_book(team_id))
  with check (public.can_keep_book(team_id) and team_id in (public.game_side_team(game_id, 'home'), public.game_side_team(game_id, 'away')));
grant select on public.game_rosters to anon, authenticated;
grant select, insert, delete on public.game_rosters to authenticated;

-- Per-game stat lines the sheet added to the stat sheets (so re-finalizing never double counts)
create table public.game_stat_lines (
  game_id bigint not null references public.league_games(id) on delete cascade,
  player_id bigint not null references public.roster_players(id) on delete cascade,
  goals int not null default 0, assists int not null default 0, shots int not null default 0,
  ground_balls int not null default 0, caused_turnovers int not null default 0, turnovers int not null default 0,
  faceoffs_won int not null default 0, faceoffs_taken int not null default 0,
  penalty_minutes int not null default 0, saves int not null default 0, goals_against int not null default 0,
  primary key (game_id, player_id)
);
create index game_stat_lines_player_idx on public.game_stat_lines (player_id);
alter table public.game_stat_lines enable row level security;
create policy "Game stat lines are public" on public.game_stat_lines for select using (true);
grant select on public.game_stat_lines to anon, authenticated;

-- Applies the official sheet to the stat sheets
create or replace function public.finalize_book(gid bigint) returns table (official text, applied int, washed int)
language plpgsql security definer set search_path = '' as $$
declare
  g public.league_games%rowtype;
  side text;
  r record;
begin
  select * into g from public.league_games where id = gid;
  if not found then raise exception 'Game not found'; end if;
  if not (public.can_run_league(g.league_id) or public.can_keep_book(g.home_team_id) or public.can_keep_book(g.away_team_id)) then
    raise exception 'Not allowed';
  end if;

  side := case when exists (select 1 from public.game_events e where e.game_id = gid and e.book_side = 'home') then 'home'
               when exists (select 1 from public.game_events e where e.game_id = gid and e.book_side = 'away') then 'away' end;

  -- Take back anything this game added before
  for r in select l.*, rp.profile_id, rp.season, rp.league_id from public.game_stat_lines l join public.roster_players rp on rp.id = l.player_id where l.game_id = gid loop
    update public.roster_players set goals = goals - r.goals, assists = assists - r.assists, shots = shots - r.shots,
      ground_balls = ground_balls - r.ground_balls, caused_turnovers = caused_turnovers - r.caused_turnovers, turnovers = turnovers - r.turnovers,
      faceoffs_won = faceoffs_won - r.faceoffs_won, faceoffs_taken = faceoffs_taken - r.faceoffs_taken,
      penalty_minutes = penalty_minutes - r.penalty_minutes, saves = saves - r.saves, goals_against = goals_against - r.goals_against
    where id = r.player_id;
    if r.profile_id is not null then
      update public.player_stats set games = games - 1, goals = goals - r.goals, assists = assists - r.assists, shots = shots - r.shots,
        ground_balls = ground_balls - r.ground_balls, caused_turnovers = caused_turnovers - r.caused_turnovers, turnovers = turnovers - r.turnovers,
        faceoffs_won = faceoffs_won - r.faceoffs_won, faceoffs_taken = faceoffs_taken - r.faceoffs_taken,
        penalty_minutes = penalty_minutes - r.penalty_minutes, saves = saves - r.saves, goals_against = goals_against - r.goals_against, updated_at = now()
      where league_id = r.league_id and user_id = r.profile_id and season is not distinct from r.season;
    end if;
  end loop;
  delete from public.game_stat_lines where game_id = gid;

  if side is null then return query select null::text, 0, 0; return; end if;

  insert into public.game_stat_lines (game_id, player_id, goals, assists, shots, ground_balls, caused_turnovers, turnovers,
    faceoffs_won, faceoffs_taken, penalty_minutes, saves, goals_against)
  select gid, pid,
    count(*) filter (where role = 'scorer'),
    count(*) filter (where role = 'assist'),
    count(*) filter (where role in ('scorer', 'shooter')),
    count(*) filter (where role = 'gb'),
    count(*) filter (where role = 'ct'),
    count(*) filter (where role = 'to'),
    count(*) filter (where role = 'fo_win'),
    count(*) filter (where role in ('fo_win', 'fo_loss')),
    coalesce(sum(mins) filter (where role = 'pen'), 0),
    count(*) filter (where role = 'save'),
    count(*) filter (where role = 'ga')
  from (
    select e.player_id as pid, case e.kind when 'goal' then 'scorer' when 'shot' then 'shooter' when 'save' then 'shooter'
      when 'ground_ball' then 'gb' when 'caused_turnover' then 'ct' when 'turnover' then 'to' when 'faceoff' then 'fo_win' when 'penalty' then 'pen' end as role, e.minutes as mins
    from public.game_events e where e.game_id = gid and e.book_side = side and e.player_id is not null
    union all select e.assist_id, 'assist', null from public.game_events e where e.game_id = gid and e.book_side = side and e.kind = 'goal' and e.assist_id is not null
    union all select e.other_id, case e.kind when 'goal' then 'ga' when 'save' then 'save' when 'faceoff' then 'fo_loss' end, null
      from public.game_events e where e.game_id = gid and e.book_side = side and e.other_id is not null and e.kind in ('goal', 'save', 'faceoff')
  ) x
  where pid is not null and role is not null
  group by pid;

  -- Everyone who dressed gets a game played, even with no stats
  insert into public.game_stat_lines (game_id, player_id)
  select distinct gid, gr.player_id from public.game_rosters gr where gr.game_id = gid
  on conflict do nothing;

  for r in select l.*, rp.profile_id, rp.season, rp.league_id from public.game_stat_lines l join public.roster_players rp on rp.id = l.player_id where l.game_id = gid loop
    update public.roster_players set goals = goals + r.goals, assists = assists + r.assists, shots = shots + r.shots,
      ground_balls = ground_balls + r.ground_balls, caused_turnovers = caused_turnovers + r.caused_turnovers, turnovers = turnovers + r.turnovers,
      faceoffs_won = faceoffs_won + r.faceoffs_won, faceoffs_taken = faceoffs_taken + r.faceoffs_taken,
      penalty_minutes = penalty_minutes + r.penalty_minutes, saves = saves + r.saves, goals_against = goals_against + r.goals_against
    where id = r.player_id;
    if r.profile_id is not null then
      update public.player_stats set games = games + 1, goals = goals + r.goals, assists = assists + r.assists, shots = shots + r.shots,
        ground_balls = ground_balls + r.ground_balls, caused_turnovers = caused_turnovers + r.caused_turnovers, turnovers = turnovers + r.turnovers,
        faceoffs_won = faceoffs_won + r.faceoffs_won, faceoffs_taken = faceoffs_taken + r.faceoffs_taken,
        penalty_minutes = penalty_minutes + r.penalty_minutes, saves = saves + r.saves, goals_against = goals_against + r.goals_against, updated_at = now()
      where league_id = r.league_id and user_id = r.profile_id and season is not distinct from r.season;
      if not found then
        insert into public.player_stats (league_id, user_id, season, games, goals, assists, shots, ground_balls, caused_turnovers, turnovers,
          faceoffs_won, faceoffs_taken, penalty_minutes, saves, goals_against)
        values (r.league_id, r.profile_id, r.season, 1, r.goals, r.assists, r.shots, r.ground_balls, r.caused_turnovers, r.turnovers,
          r.faceoffs_won, r.faceoffs_taken, r.penalty_minutes, r.saves, r.goals_against);
      end if;
    end if;
  end loop;
  return query select side, (select count(*)::int from public.game_events e where e.game_id = gid and e.book_side = side), 0;
end $$;

-- Ends a game: final score from the official sheet, standings, then stats
create or replace function public.end_game(gid bigint) returns table (official text, applied int, washed int)
language plpgsql security definer set search_path = '' as $$
declare g public.league_games%rowtype; side text; hs int; aws int;
begin
  select * into g from public.league_games where id = gid;
  if not found then raise exception 'Game not found'; end if;
  if not (public.can_run_league(g.league_id) or public.can_keep_book(g.home_team_id) or public.can_keep_book(g.away_team_id)) then
    raise exception 'Not allowed';
  end if;
  side := case when exists (select 1 from public.game_events e where e.game_id = gid and e.book_side = 'home') then 'home'
               when exists (select 1 from public.game_events e where e.game_id = gid and e.book_side = 'away') then 'away' end;
  if side is not null then
    select count(*) filter (where team_side = 'home'), count(*) filter (where team_side = 'away') into hs, aws
    from public.game_events where game_id = gid and book_side = side and kind = 'goal';
  else
    hs := g.home_score; aws := g.away_score;
  end if;
  update public.league_games set status = 'final', home_score = hs, away_score = aws, live_updated_at = now() where id = gid;
  perform public.recount_standings(g.league_id);
  return query select * from public.finalize_book(gid);
end $$;

-- Standings straight from final scores
create or replace function public.recount_standings(lid bigint) returns void
language sql security definer set search_path = '' as $$
  update public.league_teams t set
    wins = coalesce(s.w, 0), losses = coalesce(s.l, 0), ties = coalesce(s.t, 0), goals_for = coalesce(s.gf, 0), goals_against = coalesce(s.ga, 0)
  from (
    select tt.id,
      count(*) filter (where x.us > x.them) as w, count(*) filter (where x.us < x.them) as l, count(*) filter (where x.us = x.them) as t,
      sum(x.us) as gf, sum(x.them) as ga
    from public.league_teams tt
    left join (
      select home_team_id as tid, home_score as us, away_score as them from public.league_games where league_id = lid and status = 'final' and home_score is not null and away_score is not null
      union all
      select away_team_id, away_score, home_score from public.league_games where league_id = lid and status = 'final' and home_score is not null and away_score is not null
    ) x on x.tid = tt.id
    where tt.league_id = lid
    group by tt.id
  ) s
  where t.id = s.id;
$$;

revoke execute on function public.end_game(bigint), public.finalize_book(bigint), public.find_user_by_email(text), public.recount_standings(bigint) from public, anon;
grant execute on function public.end_game(bigint), public.finalize_book(bigint), public.find_user_by_email(text) to authenticated;

-- Throwaway test players, deleted after a day
create or replace function public.add_test_player(tid bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare lid bigint; n int; new_id bigint;
begin
  if not public.can_keep_book(tid) then raise exception 'Not allowed'; end if;
  select league_id into lid from public.league_teams where id = tid;
  select count(*) + 1 into n from public.roster_players where team_id = tid and expires_at is not null;
  insert into public.roster_players (league_id, team_id, name, number, expires_at)
  values (lid, tid, 'Test Player ' || n, null, now() + interval '1 day')
  returning id into new_id;
  return new_id;
end $$;
revoke execute on function public.add_test_player(bigint) from public, anon;
grant execute on function public.add_test_player(bigint) to authenticated;

create extension if not exists pg_cron;
select cron.schedule('delete-expired-test-players', '*/15 * * * *', $$delete from public.roster_players where expires_at is not null and expires_at < now()$$);

-- ---------- Join requests ----------
create table public.team_requests (
  id bigint generated always as identity primary key,
  league_id bigint not null references public.leagues(id) on delete cascade,
  team_id bigint not null references public.league_teams(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz
);
create unique index team_requests_one_pending on public.team_requests (league_id, user_id) where status = 'pending';
create index team_requests_team_idx on public.team_requests (team_id) where status = 'pending';
create index team_requests_user_idx on public.team_requests (user_id);
alter table public.team_requests enable row level security;
create policy "See your own requests and your team's" on public.team_requests for select
  using (user_id = (select auth.uid()) or public.is_team_manager(team_id) or public.can_run_league(league_id));
create policy "Players with a profile ask to join a team" on public.team_requests for insert
  with check (user_id = (select auth.uid()) and status = 'pending'
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()))
    and public.team_league(team_id) = league_id);
create policy "Players cancel their own pending request" on public.team_requests for delete
  using (user_id = (select auth.uid()) and status = 'pending');

create or replace function public.decide_team_request(rid bigint, approve boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.team_requests%rowtype; p public.profiles%rowtype;
begin
  select * into r from public.team_requests where id = rid for update;
  if not found or r.status <> 'pending' then return 'gone'; end if;
  if not (public.is_team_manager(r.team_id) or public.can_run_league(r.league_id)) then raise exception 'Not allowed'; end if;
  update public.team_requests set status = case when approve then 'approved' else 'declined' end,
    decided_by = (select auth.uid()), decided_at = now() where id = rid;
  if approve then
    select * into p from public.profiles where id = r.user_id;
    insert into public.league_members (league_id, user_id, role) values (r.league_id, r.user_id, 'player') on conflict do nothing;
    if not exists (select 1 from public.roster_players where team_id = r.team_id and profile_id = r.user_id) then
      insert into public.roster_players (league_id, team_id, profile_id, name, number, position)
      values (r.league_id, r.team_id, r.user_id, coalesce(p.display_name, 'New player'), p.jersey_number, p.position);
    end if;
  end if;
  return case when approve then 'approved' else 'declined' end;
end $$;
revoke execute on function public.decide_team_request(bigint, boolean) from public, anon;
grant execute on function public.decide_team_request(bigint, boolean) to authenticated;

grant select, insert, update, delete on public.book_passes, public.team_managers, public.team_requests to authenticated;
grant select on public.team_managers to anon;

-- ---------- Team pages ----------
create table public.club_posts (
  id bigint generated always as identity primary key,
  club_id bigint not null references public.clubs on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null default 'highlight' check (kind in ('highlight', 'trophy')),
  media_url text not null,
  media_type text not null check (media_type in ('image', 'video')),
  caption text check (char_length(caption) <= 500),
  created_at timestamptz not null default now()
);
alter table public.club_posts enable row level security;
create index club_posts_club_idx on public.club_posts (club_id, created_at desc);
create index club_posts_user_idx on public.club_posts (user_id);

create or replace function public.can_manage_club(cid bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_site_admin()
    or exists (select 1 from public.clubs c where c.id = cid and c.created_by = (select auth.uid()))
    or exists (select 1 from public.league_teams t where t.club_id = cid
               and (public.is_team_manager(t.id) or public.can_run_league(t.league_id)));
$$;

create or replace function public.is_club_member(cid bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_manage_club(cid)
    or exists (select 1 from public.roster_players r join public.league_teams t on t.id = r.team_id
               where t.club_id = cid and r.profile_id = (select auth.uid()));
$$;

create or replace function public.make_club_for_team() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.club_id is null then
    insert into public.clubs (name, color, created_by) values (new.name, case when new.color ~* '^#[0-9a-f]{6}$' then new.color end, null)
    returning id into new.club_id;
  end if;
  return new;
end $$;
create trigger league_teams_make_club before insert on public.league_teams for each row execute function public.make_club_for_team();

create or replace function public.link_team_to_club(tid bigint, cid bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare old_club bigint;
begin
  if not (public.is_team_manager(tid) or public.can_run_league(public.team_league(tid))) then
    raise exception 'You do not manage that team';
  end if;
  if not public.can_manage_club(cid) then raise exception 'You do not run that team page'; end if;
  select club_id into old_club from public.league_teams where id = tid;
  update public.league_teams set club_id = cid where id = tid;
  delete from public.clubs c where c.id = old_club and c.id <> cid
    and not exists (select 1 from public.league_teams t where t.club_id = c.id)
    and not exists (select 1 from public.club_posts p where p.club_id = c.id);
end $$;
revoke execute on function public.link_team_to_club(bigint, bigint) from anon;

create policy "Team pages are public" on public.clubs for select using (true);
create policy "Team page owners edit" on public.clubs for update to authenticated using (public.can_manage_club(id)) with check (public.can_manage_club(id));
create policy "Team posts are public" on public.club_posts for select using (true);
create policy "Team members post" on public.club_posts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_club_member(club_id));
create policy "Posters and owners delete" on public.club_posts for delete to authenticated
  using (user_id = (select auth.uid()) or public.can_manage_club(club_id));
grant select on public.clubs, public.club_posts to anon, authenticated;
grant update (name, logo_url, color, hometown, bio) on public.clubs to authenticated;
grant insert (club_id, kind, media_url, media_type, caption) on public.club_posts to authenticated;
grant delete on public.club_posts to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('league-logos', 'league-logos', true, 5242880, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'])
on conflict (id) do nothing;
create policy "League owners upload logos" on storage.objects for insert to authenticated
  with check (bucket_id = 'league-logos' and public.can_run_league(((storage.foldername(name))[1])::bigint));
create policy "League owners replace logos" on storage.objects for update to authenticated
  using (bucket_id = 'league-logos' and public.can_run_league(((storage.foldername(name))[1])::bigint));
create policy "League owners delete logos" on storage.objects for delete to authenticated
  using (bucket_id = 'league-logos' and public.can_run_league(((storage.foldername(name))[1])::bigint));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-media', 'team-media', true, 104857600,
  array['image/png','image/jpeg','image/webp','image/gif','image/heic','video/mp4','video/quicktime','video/webm'])
on conflict (id) do nothing;
create policy "Team members upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'team-media' and public.is_club_member(((storage.foldername(name))[1])::bigint));
create policy "Uploaders and owners delete media" on storage.objects for delete to authenticated
  using (bucket_id = 'team-media' and (owner_id = (select auth.uid())::text or public.can_manage_club(((storage.foldername(name))[1])::bigint)));

-- ---------- Attendance ----------
create or replace view public.player_attendance with (security_invoker = on) as
with present as (
  select game_id, team_id, player_id as pid from public.game_rosters
  union select e.game_id, case when e.team_side = 'home' then g.home_team_id else g.away_team_id end, e.player_id
    from public.game_events e join public.league_games g on g.id = e.game_id where e.player_id is not null and e.kind <> 'save'
  union select e.game_id, case when e.team_side = 'home' then g.home_team_id else g.away_team_id end, e.assist_id
    from public.game_events e join public.league_games g on g.id = e.game_id where e.assist_id is not null
),
tracked as (
  select distinct p.game_id, p.team_id from present p
  join public.league_games g on g.id = p.game_id and g.status = 'final' and p.team_id in (g.home_team_id, g.away_team_id)
)
select r.id as roster_player_id, r.team_id, r.profile_id,
  count(distinct t.game_id)::int as team_games,
  count(distinct p.game_id)::int as games_played
from public.roster_players r
join tracked t on t.team_id = r.team_id
left join present p on p.game_id = t.game_id and p.team_id = r.team_id and p.pid = r.id
group by r.id, r.team_id, r.profile_id;
grant select on public.player_attendance to anon, authenticated;

-- ---------- Homepage spotlight ----------
create table public.site_spotlight (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default true,
  eyebrow text check (char_length(eyebrow) <= 40),
  title text not null check (char_length(title) between 1 and 90),
  body text check (char_length(body) <= 300),
  image_url text,
  primary_label text check (char_length(primary_label) <= 40),
  primary_url text check (primary_url ~* '^(https://|/)'),
  secondary_label text check (char_length(secondary_label) <= 40),
  secondary_url text check (secondary_url ~* '^(https://|/)'),
  accent text not null default '#d7263d' check (accent ~* '^#[0-9a-f]{6}$'),
  updated_at timestamptz not null default now()
);
alter table public.site_spotlight enable row level security;
create policy "Spotlight is public" on public.site_spotlight for select using (true);
create policy "Admins edit spotlight" on public.site_spotlight for update to authenticated using (public.is_site_admin()) with check (public.is_site_admin());
grant select on public.site_spotlight to anon, authenticated;
grant update (enabled, eyebrow, title, body, image_url, primary_label, primary_url, secondary_label, secondary_url, accent, updated_at) on public.site_spotlight to authenticated;
insert into public.site_spotlight (id, eyebrow, title, body, primary_label, primary_url, secondary_label, secondary_url)
values (1, 'Tournaments', 'Run your tournament on Lacrosse HQ',
  'Brackets, live scores and stats that count toward every player''s career line. Teams find you right from this page.',
  'See upcoming tournaments', '/?kind=tournament#results', 'Register a tournament', '/leagues/new');

-- ---------- Direct messages ----------
create table public.direct_messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index direct_messages_recipient_unread_idx on public.direct_messages (recipient_id) where read_at is null;
create index direct_messages_pair_idx on public.direct_messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at desc);
create index direct_messages_sender_idx on public.direct_messages (sender_id, created_at desc);
create index direct_messages_recipient_idx on public.direct_messages (recipient_id, created_at desc);
alter table public.direct_messages enable row level security;
create policy "People read their own conversations" on public.direct_messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy "People send as themselves" on public.direct_messages for insert to authenticated
  with check (sender_id = (select auth.uid()));
revoke update on public.direct_messages from anon, authenticated;
grant select, insert on public.direct_messages to authenticated;
create or replace function public.mark_messages_read(other uuid) returns void
language sql security definer set search_path = public as $$
  update public.direct_messages set read_at = now()
  where recipient_id = (select auth.uid()) and sender_id = other and read_at is null;
$$;
revoke all on function public.mark_messages_read(uuid) from public, anon;
grant execute on function public.mark_messages_read(uuid) to authenticated;
