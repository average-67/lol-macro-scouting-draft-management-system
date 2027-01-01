create schema events;
create schema raw;

create type region as enum ('North America','Europe','Korea','China','Brazil','Latin America','Japan','Southeast Asia','South Asia','Asia-Pacific','Oceania','Middle East');
create type tier as enum ('S','A','B','C','D');
create type tier_type as enum ('main','qualifier','showmatch');
create type data_source as enum ('hackathon','open access');
create type match_status as enum ('planned','played','excluded');
create type excluded_reason as enum ('marked as wrong by GRID','not finished','no game data','missing here');
create type load_kind as enum ('full','night');
create type load_status as enum ('running','completed','failed','refused');
create type match_change as enum ('added','changed','removed');
create type role as enum ('top','jungle','mid','bot','support');
create type side as enum ('blue','red');
create type draft_action as enum ('ban','pick');
create type item_kind as enum ('finished','boots','ward','other');
create type item_action as enum ('bought','sold');
create type ward_action as enum ('bought','placed');
create type objective_kind as enum ('dragon','grubs','herald','baron','atakhan','tower','inhibitor','plate','scuttle');
create type lane as enum ('top','mid','bot');
create type dragon_type as enum ('infernal','mountain','cloud','ocean','hextech','chemtech','elder');
create type lane_setup as enum ('standard','lane swap','other');
create type buff_kind as enum ('baron');

create table teams (
  id int primary key,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  short_name text not null,
  country_code char(2) check (country_code ~ '^[a-z]{2}$'),
  region region,
  main_colour text check (main_colour ~ '^#[0-9a-f]{6}$'),
  is_tracked boolean not null default false,
  unique (slug) deferrable initially deferred
);

create table players (
  id int primary key,
  slug text not null check (slug <> ''),
  name text not null,
  country_code char(2) check (country_code ~ '^[a-z]{2}$'),
  region region,
  unique (slug) deferrable initially deferred
);

create table leagues (
  id int primary key,
  slug text not null unique,
  name text not null unique,
  region region,
  is_international boolean not null default false
);

create table tournaments (
  id int primary key,
  league_id int not null references leagues,
  slug text not null unique,
  name text not null,
  year smallint not null check (year between 2011 and 2100),
  tier tier,
  tier_type tier_type not null default 'main',
  unique (league_id, year, name)
);

create table patches (
  id smallint primary key,
  major smallint not null,
  minor smallint not null check (minor between 0 and 99),
  name text not null unique,
  game_version text not null unique,
  check (id = major * 100 + minor)
);

create table champions (
  id int primary key,
  slug text not null unique,
  name text not null unique,
  picture text not null,
  classes text[] not null
);

create table items (
  id int primary key,
  name text not null,
  kind item_kind not null
);

create table matches (
  id int primary key,
  tournament_id int not null references tournaments,
  stage text,
  group_name text,
  best_of smallint check (best_of between 1 and 7),
  started_at timestamptz not null,
  team_1_id int not null references teams,
  team_2_id int not null references teams,
  status match_status not null,
  team_1_score smallint,
  team_2_score smallint,
  excluded_reason excluded_reason,
  unique (started_at, team_1_id, team_2_id),
  check (team_1_id < team_2_id),
  check ((status = 'excluded') = (excluded_reason is not null)),
  check (status <> 'planned' or team_1_score is null)
);

create table games (
  id int primary key,
  match_id int not null references matches on delete cascade,
  game_number smallint not null check (game_number between 1 and 7),
  patch_id smallint references patches,
  started_at timestamptz not null,
  duration_seconds int check (duration_seconds > 0),
  source data_source not null,
  has_timeline boolean generated always as (source = 'hackathon') stored,
  unique (match_id, game_number)
);

create table team_games (
  game_id int not null references games on delete cascade,
  team_id int not null references teams,
  opponent_id int not null,
  side side not null,
  is_winner boolean not null,
  kills smallint,
  towers smallint,
  inhibitors smallint,
  dragons smallint,
  grubs smallint,
  heralds smallint,
  barons smallint,
  atakhans smallint,
  baron_buff_gold int,
  primary key (game_id, team_id),
  check (opponent_id <> team_id),
  foreign key (game_id, opponent_id) references team_games (game_id, team_id) deferrable initially deferred,
  unique (game_id, side)
);
create unique index one_winner on team_games (game_id) where is_winner;
create index on team_games (team_id, opponent_id);
create index on team_games (opponent_id);

create table player_games (
  game_id int not null,
  player_id int not null references players,
  team_id int not null,
  role role,
  champion_id int not null references champions,
  kills smallint,
  deaths smallint,
  assists smallint,
  damage_dealt int,
  damage_taken int,
  double_kills smallint,
  triple_kills smallint,
  quadra_kills smallint,
  penta_kills smallint,
  gold_earned int,
  lane_cs smallint,
  jungle_cs smallint,
  vision_score real,
  wards_destroyed smallint,
  enemy_half_share real,
  item_runes text[],
  primary key (game_id, player_id),
  foreign key (game_id, team_id) references team_games on delete cascade,
  unique (game_id, champion_id),
  unique (game_id, team_id, role)
);
create index on player_games (player_id);
create index on player_games (team_id);
create index on player_games (champion_id, role);

create table draft_steps (
  game_id int not null,
  step_number smallint not null check (step_number between 1 and 21),
  action draft_action not null,
  team_id int not null,
  champion_id int references champions,
  primary key (game_id, step_number),
  unique (game_id, champion_id),
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on draft_steps (champion_id);

create table assist_pairs (
  game_id int not null,
  killer_id int not null,
  assister_id int not null,
  kills smallint not null check (kills > 0),
  primary key (game_id, killer_id, assister_id),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, assister_id) references player_games on delete cascade
);

create table player_minutes (
  game_id int not null,
  player_id int not null,
  minute smallint not null check (minute > 0),
  gold int,
  xp int,
  cs real,
  primary key (game_id, player_id, minute),
  foreign key (game_id, player_id) references player_games on delete cascade
);

create table events.kills (
  game_id int not null,
  event_number smallint not null,
  happened_at real not null,
  killer_id int,
  victim_id int not null,
  killer_team_id int,
  victim_team_id int not null,
  assister_ids int[] not null,
  killer_x real,
  killer_y real,
  victim_x real,
  victim_y real,
  respawn_seconds smallint,
  primary key (game_id, event_number),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_team_id) references team_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade,
  unique (game_id, happened_at, victim_id),
  check (victim_team_id <> killer_team_id)
);

create table events.objectives (
  game_id int not null,
  event_number smallint not null,
  happened_at real not null check (happened_at >= 0),
  team_id int not null,
  player_id int,
  kind objective_kind not null,
  dragon_type dragon_type,
  lane lane,
  tower_tier smallint check (tower_tier between 1 and 4),
  respawned_at real,
  primary key (game_id, event_number),
  foreign key (game_id, team_id) references team_games on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade
);

create table events.items (
  game_id int not null,
  event_number int not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  action item_action not null,
  item_id int not null references items,
  is_kept boolean,
  primary key (game_id, event_number),
  check ((action = 'sold') = (is_kept is null)),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on events.items (game_id, player_id, event_number);

create table events.level_ups (
  game_id int not null,
  event_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  level smallint not null check (level between 2 and 25),
  primary key (game_id, event_number),
  unique (game_id, player_id, level),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table events.ultimates (
  game_id int not null,
  event_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  primary key (game_id, event_number),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table events.control_wards (
  game_id int not null,
  event_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  action ward_action not null,
  x real,
  y real,
  primary key (game_id, event_number),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table events.buffs (
  game_id int not null,
  event_number smallint not null,
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  kind buff_kind not null,
  ended_at real,
  primary key (game_id, event_number),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table events.movement (
  game_id int not null,
  player_id int not null,
  minute smallint not null check (minute >= 0),
  team_id int not null,
  xs real[] not null,
  ys real[] not null,
  primary key (game_id, player_id, minute),
  check (cardinality(xs) = cardinality(ys) and cardinality(xs) between 1 and 12),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table raw.team_games (
  game_id int not null,
  team_id int not null,
  stats jsonb not null,
  primary key (game_id, team_id),
  foreign key (game_id, team_id) references team_games on delete cascade
);

create table raw.player_games (
  game_id int not null,
  player_id int not null,
  stats jsonb not null,
  primary key (game_id, player_id),
  foreign key (game_id, player_id) references player_games on delete cascade
);

create table data_loading.load_logs (
  id int generated always as identity primary key,
  kind load_kind not null default 'full',
  status load_status not null default 'running',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_seconds real generated always as (extract(epoch from finished_at - started_at)) stored,
  code_version text not null,
  matches_added int,
  matches_changed int,
  matches_removed int,
  matches_unchanged int,
  grid_checked_at timestamptz,
  message text,
  check ((status = 'running') = (finished_at is null)),
  check (status not in ('failed', 'refused') or message is not null)
);

create table data_loading.load_log_matches (
  load_log_id int not null references data_loading.load_logs on delete cascade,
  match_id int not null,
  change match_change not null,
  primary key (load_log_id, match_id)
);

create table data_loading.match_hashes (
  match_id int primary key references matches on delete cascade,
  content_hash text not null,
  load_log_id int not null references data_loading.load_logs
);

create table data_loading.grid_ids (
  kind text not null,
  grid_id text not null,
  id int not null,
  primary key (kind, grid_id)
);

create table data_loading.grid_fields (
  name text primary key,
  fields text not null
);
