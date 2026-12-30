-- The tables of Lookout (League of Legends). After the first release this file never changes: add a new version with Alembic (see README.md).
--   public    lists, games and the numbers per game: what pages normally read
--   events    one row per thing that happened: the smallest facts, so any new metric can be worked out
--   raw       every other number GRID gives, as it came: nothing is lost, even before it has a column
--   data_loading  what the updates did, and which of our numbers is which GRID ID
-- A table holds what GRID sends, once. What we count ourselves from it (leads, first dragons, tactics) is a view in views.sql, so two numbers can never disagree.
-- Every table in events starts the same: game, number in the game, when, who, for which team. "action" is what was done, "kind" is what sort of thing it is.
-- "timeline only" in a note: known only for the hackathon games. An empty value means "not known", never 0. GRID IDs are only in data_loading.grid_ids.
-- happened_at = seconds after the start of the game.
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
create type lane_setup as enum ('standard','lane swap','other'); -- made by the view team_tactics
create type buff_kind as enum ('baron');

-- One row per team: the teams we follow and everyone they played.
create table teams (
  id int primary key, -- our own number
  slug text not null check (slug ~ '^[a-z0-9-]+$'), -- page address and logo file name
  name text not null,
  short_name text not null, -- C9
  country_code char(2) check (country_code ~ '^[a-z]{2}$'), -- flag
  region region, -- filter
  main_colour text check (main_colour ~ '^#[0-9a-f]{6}$'), -- the team's colour, for a badge when there is no logo
  is_tracked boolean not null default false, -- a team we follow: every match of it is loaded, also by the night job. The others are here because they played one of these. Today: the teams in the hackathon files
  unique (slug) deferrable initially deferred -- two teams may swap addresses in one update
);

-- One row per player. Team and role are not here: they are in player_games, game by game.
create table players (
  id int primary key, -- our own number
  slug text not null check (slug <> ''), -- page address
  name text not null, -- name in the game
  country_code char(2) check (country_code ~ '^[a-z]{2}$'), -- flag
  region region, -- filter
  unique (slug) deferrable initially deferred
);

-- One competition: LCS, LCK, Worlds.
create table leagues (
  id int primary key,
  slug text not null unique,
  name text not null unique,
  region region, -- empty when it covers several regions
  is_international boolean not null default false
);

-- One event of a league: a split, a stage, one Worlds.
create table tournaments (
  id int primary key,
  league_id int not null references leagues,
  slug text not null unique, -- page address and filter
  name text not null, -- Split 3
  year smallint not null check (year between 2011 and 2100), -- the season, not always the calendar year: qualifiers for 2027 start in November 2026
  tier tier, -- importance, as on Liquipedia; empty: a new league that is not in our list yet
  tier_type tier_type not null default 'main',
  unique (league_id, year, name)
);

-- One row per game version.
create table patches (
  id smallint primary key, -- 1617, so patches sort and filter as numbers
  major smallint not null, -- first part of game_version, as a number: the 16 of 16.17
  minor smallint not null check (minor between 0 and 99), -- second part of game_version, as a number, so 16.9 sorts before 16.10
  name text not null unique, -- the name people use, shown on the page: 26.17
  game_version text not null unique, -- the number inside the game files: 16.17 for patch 26.17
  check (id = major * 100 + minor)
);

-- One row per champion.
create table champions (
  id int primary key, -- Riot's own number
  slug text not null unique, -- page address
  name text not null unique,
  picture text not null, -- picture file name: Wukong is MonkeyKing
  classes text[] not null -- type of champion, one or two: Fighter, Assassin
);

-- One row per item.
create table items (
  id int primary key, -- Riot's own number, also the picture name
  name text not null,
  kind item_kind not null -- finished: a complete item; boots: upgraded boots; ward: Control Ward, Stealth Ward, Farsight Alteration, Oracle Lens; other: parts, starting items, potions
);

-- Two teams meet: best of 1, 3 or 5. GRID calls this a series.
create table matches (
  id int primary key,
  tournament_id int not null references tournaments,
  stage text, -- part of the tournament: Regular Season, Swiss, Playoffs
  group_name text, -- part of the stage: Group A. Empty when the stage has no groups, or GRID does not say
  best_of smallint check (best_of between 1 and 7),
  started_at timestamptz not null, -- for a planned match: when it should start
  team_1_id int not null references teams,
  team_2_id int not null references teams,
  status match_status not null, -- planned: not played yet; played: its games are here; excluded: played, but its data cannot be used, see excluded_reason
  team_1_score smallint, -- games won by team 1; empty: not played yet, or not known
  team_2_score smallint, -- games won by team 2; empty: as team_1_score
  excluded_reason excluded_reason, -- why an excluded match has no games here; empty for all others
  unique (started_at, team_1_id, team_2_id),
  check (team_1_id < team_2_id),
  check ((status = 'excluded') = (excluded_reason is not null)),
  check (status <> 'planned' or team_1_score is null)
);

-- One game. The centre: every number belongs to one game.
create table games (
  id int primary key,
  match_id int not null references matches on delete cascade,
  game_number smallint not null check (game_number between 1 and 7),
  patch_id smallint references patches, -- the game version; empty for the first games of 2024: GRID does not say it
  started_at timestamptz not null,
  duration_seconds int check (duration_seconds > 0), -- how long it was played, without pauses, when known. GRID sends the start and the length, never the end
  source data_source not null, -- hackathon: the files of the hackathon, with every event; open access: GRID Open Access, only the final numbers
  has_timeline boolean generated always as (source = 'hackathon') stored, -- we know what happened when, so the event tables have rows. PostgreSQL fills it from source
  unique (match_id, game_number)
);

-- One team in one game: two rows per game. The end result of the game, as on the scoreboard. What happened when is in events and the view team_minutes.
create table team_games (
  game_id int not null references games on delete cascade,
  team_id int not null references teams,
  opponent_id int not null,
  side side not null,
  is_winner boolean not null, -- the only place that says who won the game
  kills smallint, -- as on the scoreboard. Sometimes more than the sum of the players: a kill by a tower counts only here
  towers smallint, -- towers destroyed: all of them, also the two at the nexus, which can fall twice
  inhibitors smallint,
  dragons smallint,
  grubs smallint,
  heralds smallint,
  barons smallint,
  atakhans smallint, -- Atakhans taken; only in 2025: Riot removed it for 2026
  baron_buff_gold int, -- timeline only; gold gained while the Baron buff was on; empty before March 2025, GRID did not send it
  primary key (game_id, team_id),
  check (opponent_id <> team_id),
  foreign key (game_id, opponent_id) references team_games (game_id, team_id) deferrable initially deferred,
  unique (game_id, side)
);
create unique index one_winner on team_games (game_id) where is_winner;
create index on team_games (team_id, opponent_id);
create index on team_games (opponent_id);

-- One player in one game: ten rows per game.
create table player_games (
  game_id int not null,
  player_id int not null references players,
  team_id int not null, -- the team the player had in this game
  role role,
  champion_id int not null references champions,
  kills smallint,
  deaths smallint,
  assists smallint, -- kills of teammates this player helped with. Who helped whom is in assist_pairs
  damage_dealt int, -- timeline only
  damage_taken int, -- timeline only
  double_kills smallint, -- 2 kills in a row, as GRID counts them
  triple_kills smallint,
  quadra_kills smallint,
  penta_kills smallint,
  gold_earned int, -- all gold of the game
  lane_cs smallint, -- minions killed
  jungle_cs smallint, -- jungle monsters killed
  vision_score real, -- timeline only; Riot's own score for all wards placed and cleared
  wards_destroyed smallint, -- timeline only; enemy wards
  enemy_half_share real, -- timeline only; part of the time on the enemy half, 0 to 1; empty before March 2025, GRID did not send it
  item_runes text[], -- timeline only; the three runes that give an item: Magical Footwear, Biscuit Delivery, Triple Tonic. GRID does not send the others
  primary key (game_id, player_id),
  foreign key (game_id, team_id) references team_games on delete cascade,
  unique (game_id, champion_id),
  unique (game_id, team_id, role)
);
create index on player_games (player_id);
create index on player_games (team_id);
create index on player_games (champion_id, role);

-- One ban or pick: 20 per game.
create table draft_steps (
  game_id int not null,
  step_number smallint not null check (step_number between 1 and 21),
  action draft_action not null,
  team_id int not null,
  champion_id int references champions, -- empty: no ban was made
  primary key (game_id, step_number),
  unique (game_id, champion_id),
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on draft_steps (champion_id);

-- Which two players work together: how many kills of the first the second helped with, in one game. Only the pair is new here, the total per player is player_games.assists. It is a table because GRID gives the pairs also for games without events. Very rarely the helper is an enemy: Renata Glasc's ultimate does that.
create table assist_pairs (
  game_id int not null,
  killer_id int not null, -- who made the kills
  assister_id int not null, -- who helped
  kills smallint not null check (kills > 0), -- kills they made together
  primary key (game_id, killer_id, assister_id),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, assister_id) references player_games on delete cascade
);

-- What GRID says a player has at every full minute. Leads, level and kills so far are in the view player_minute_facts.
create table player_minutes (
  game_id int not null,
  player_id int not null,
  minute smallint not null check (minute > 0), -- 10: at 10:00
  gold int, -- worth of all items and the gold in the pocket; empty when the feed had a gap
  xp int, -- empty when the feed had a gap
  cs real, -- estimated between two readings, empty when unknown
  primary key (game_id, player_id, minute),
  foreign key (game_id, player_id) references player_games on delete cascade
);

-- One kill. Places run from 0 to 1 on the map picture, from the top left, with the killer's own base at the bottom left.
create table events.kills (
  game_id int not null,
  event_number smallint not null, -- order in the game
  happened_at real not null,
  killer_id int, -- empty: killed by towers, minions or monsters
  victim_id int not null,
  killer_team_id int, -- empty: as killer_id
  victim_team_id int not null,
  assister_ids int[] not null, -- players who helped
  killer_x real,
  killer_y real,
  victim_x real,
  victim_y real,
  respawn_seconds smallint, -- how long the victim was dead
  primary key (game_id, event_number),
  foreign key (game_id, killer_id) references player_games on delete cascade,
  foreign key (game_id, victim_id) references player_games on delete cascade,
  foreign key (game_id, killer_team_id) references team_games on delete cascade,
  foreign key (game_id, victim_team_id) references team_games on delete cascade,
  unique (game_id, happened_at, victim_id),
  check (victim_team_id <> killer_team_id)
);

-- One dragon, baron, tower, plate and so on.
create table events.objectives (
  game_id int not null,
  event_number smallint not null, -- order in the game
  happened_at real not null check (happened_at >= 0),
  team_id int not null, -- who took it
  player_id int, -- who took it, when known
  kind objective_kind not null,
  dragon_type dragon_type,
  lane lane,
  tower_tier smallint check (tower_tier between 1 and 4), -- towers: 1 outer, 2 inner, 3 inhibitor tower, 4 at the nexus (no lane); plates: 1 to 3, only since 2026
  respawned_at real, -- inhibitors only: when it stood again
  primary key (game_id, event_number),
  foreign key (game_id, team_id) references team_games on delete cascade,
  foreign key (game_id, player_id) references player_games on delete cascade
);

-- Every item a player bought or sold, also parts and potions. The view item_facts numbers the finished ones.
create table events.items (
  game_id int not null,
  event_number int not null, -- order in the game
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  action item_action not null,
  item_id int not null references items,
  is_kept boolean, -- the player still had it at the end of the game; empty when it was sold
  primary key (game_id, event_number),
  check ((action = 'sold') = (is_kept is null)),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);
create index on events.items (game_id, player_id, event_number);

-- One level reached.
create table events.level_ups (
  game_id int not null,
  event_number smallint not null, -- order in the game
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  level smallint not null check (level between 2 and 25),
  primary key (game_id, event_number),
  unique (game_id, player_id, level),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- One use of an ultimate (R). GRID sends no other spell for League, so there is nothing to store for Q, W and E.
create table events.ultimates (
  game_id int not null,
  event_number smallint not null, -- order in the game
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  primary key (game_id, event_number),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- One Control Ward bought or placed. GRID has no ward events: "placed" is the moment it left the player's items, and x, y is where the player stood.
create table events.control_wards (
  game_id int not null,
  event_number smallint not null, -- order in the game
  happened_at real not null,
  player_id int not null,
  team_id int not null,
  action ward_action not null,
  x real, -- 0 to 1 on the map picture, own base at the bottom left: x > y is the enemy half
  y real,
  primary key (game_id, event_number),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- A buff on one player. GRID sends only the Baron buff; another one would be another kind.
create table events.buffs (
  game_id int not null,
  event_number smallint not null, -- order in the game
  happened_at real not null, -- when the player got it
  player_id int not null,
  team_id int not null,
  kind buff_kind not null,
  ended_at real, -- empty: until the end of the game, or GRID did not say
  primary key (game_id, event_number),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- Where every player was, every 5 seconds: one row per player and minute. Read it through the view movement_points.
create table events.movement (
  game_id int not null,
  player_id int not null,
  minute smallint not null check (minute >= 0),
  team_id int not null,
  xs real[] not null, -- 0 to 1 on the map picture, own base at the bottom left. The first is second 0 of the minute, then 5, 10. Empty: dead or not known
  ys real[] not null, -- as xs, from the top
  primary key (game_id, player_id, minute),
  check (cardinality(xs) = cardinality(ys) and cardinality(xs) between 1 and 12),
  foreign key (game_id, player_id) references player_games on delete cascade,
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- Every number GRID gives for a team at the end of a game.
create table raw.team_games (
  game_id int not null,
  team_id int not null,
  stats jsonb not null,
  primary key (game_id, team_id),
  foreign key (game_id, team_id) references team_games on delete cascade
);

-- Every number GRID gives for a player at the end of a game.
create table raw.player_games (
  game_id int not null,
  player_id int not null,
  stats jsonb not null,
  primary key (game_id, player_id),
  foreign key (game_id, player_id) references player_games on delete cascade
);

-- One row per update, also for one that failed.
create table data_loading.load_logs (
  id int generated always as identity primary key,
  kind load_kind not null default 'full', -- full: every match file was compared; night: only what GRID changed since the last good run
  status load_status not null default 'running', -- running; completed: saved; failed: an error, nothing was saved; refused: too much would change, nothing was saved until a person says yes
  started_at timestamptz not null default now(),
  finished_at timestamptz, -- empty while it runs
  duration_seconds real generated always as (extract(epoch from finished_at - started_at)) stored, -- how long it took
  code_version text not null, -- fingerprint of our loading code: when it differs from the run before, it is normal that many matches change
  matches_added int, -- matches that were not here before
  matches_changed int, -- matches with a different number
  matches_removed int, -- matches no longer in the files
  matches_unchanged int, -- checked and left alone
  grid_checked_at timestamptz, -- everything GRID changed until this moment is here. The next night starts at the newest one
  message text, -- the error, or the reason a person gave for a large change
  check ((status = 'running') = (finished_at is null)),
  check (status not in ('failed', 'refused') or message is not null)
);

-- What each update did to each match.
create table data_loading.load_log_matches (
  load_log_id int not null references data_loading.load_logs on delete cascade,
  match_id int not null, -- no link: a removed match stays in the log
  change match_change not null,
  primary key (load_log_id, match_id)
);

-- One fingerprint of all rows of a match. The next update compares it: the same fingerprint means nothing to do.
create table data_loading.match_hashes (
  match_id int primary key references matches on delete cascade,
  content_hash text not null, -- md5 of every row of the match
  load_log_id int not null references data_loading.load_logs -- the update that last wrote the match
);

-- Which of our numbers belongs to which GRID ID. Only the update reads it: no page and no API may show it.
create table data_loading.grid_ids (
  kind text not null, -- what the number is of: team, player, match, game...
  grid_id text not null, -- GRID's ID; its name for things without an ID, such as a league
  id int not null, -- our number: the id in the table of that kind
  primary key (kind, grid_id)
);

-- The fields GRID lets our key read. Finding them takes minutes, so they are kept.
create table data_loading.grid_fields (
  name text primary key, -- the part of GRID and its version
  fields text not null -- the names, as a query needs them
);
