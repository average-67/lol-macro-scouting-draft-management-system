-- Views hold no data. They are dropped and made again on every update, so this file can be edited freely.
-- "left join" on purpose: PostgreSQL then skips every list a question does not use.

-- Each game with everything you can filter by.
create view game_info as
select g.id game_id, g.match_id, g.game_number, g.started_at, g.duration_seconds, g.source, g.has_timeline,
  (g.started_at at time zone 'UTC')::date not between '2026-01-01' and '2026-06-30' has_all_wards, -- GRID missed Control Wards in these months
  g.patch_id, p.name patch, m.stage, m.group_name, m.best_of, m.tournament_id, t.name tournament, t.year, t.tier, t.tier_type,
  t.league_id, l.name league, l.is_international
from games g left join patches p on p.id = g.patch_id left join matches m on m.id = g.match_id
left join tournaments t on t.id = m.tournament_id left join leagues l on l.id = t.league_id;

-- One team in one game with all its numbers and all filters. Every team metric starts here.
create view team_game_facts as
select tg.*, t.name team, o.name opponent,
  i.match_id, i.game_number, i.started_at, i.duration_seconds, i.source, i.has_timeline, i.has_all_wards, i.patch_id, i.patch, i.stage, i.group_name, i.best_of,
  i.tournament_id, i.tournament, i.year, i.tier, i.tier_type, i.league_id, i.league, i.is_international
from team_games tg left join game_info i on i.game_id = tg.game_id
left join teams t on t.id = tg.team_id left join teams o on o.id = tg.opponent_id;

-- One player in one game with all numbers and all filters. Every player metric starts here.
create view player_game_facts as
select pg.*, p.name player, c.name champion, t.name team, o.name opponent, tg.opponent_id, tg.side, tg.is_winner, tg.kills team_kills,
  pg.damage_dealt::real / nullif((select sum(m.damage_dealt) from player_games m where m.game_id = pg.game_id and m.team_id = pg.team_id), 0) damage_share,
  i.match_id, i.game_number, i.started_at, i.duration_seconds, i.source, i.has_timeline, i.has_all_wards, i.patch_id, i.patch, i.stage, i.group_name, i.best_of,
  i.tournament_id, i.tournament, i.year, i.tier, i.tier_type, i.league_id, i.league, i.is_international
from player_games pg left join team_games tg on tg.game_id = pg.game_id and tg.team_id = pg.team_id
left join game_info i on i.game_id = pg.game_id left join players p on p.id = pg.player_id left join champions c on c.id = pg.champion_id
left join teams t on t.id = pg.team_id left join teams o on o.id = tg.opponent_id;

-- The first kill, tower, dragon and so on of a game, seen from both teams: is_first says if this team got it, happened_at when. No row when nobody took one.
create view team_firsts as
select tg.game_id, tg.team_id, 'kill' kind, k.killer_team_id = tg.team_id is_first, k.happened_at, k.killer_id player_id
from team_games tg cross join lateral (select * from events.kills f where f.game_id = tg.game_id and f.killer_id is not null order by f.event_number limit 1) k
union all select tg.game_id, tg.team_id, o.kind::text, o.team_id = tg.team_id, o.happened_at, o.player_id
from team_games tg join events.objectives o on o.game_id = tg.game_id and o.number_of_kind = 1;

-- Who played where, in which role, and when.
create view rosters as
select pg.team_id, pg.player_id, pg.role, count(*) games, min(g.started_at)::date first_game, max(g.started_at)::date last_game
from player_games pg join games g on g.id = pg.game_id where pg.role is not null group by 1, 2, 3;

-- Each player with the team of the latest game.
create view player_list as
select distinct on (p.id) p.*, pg.team_id, t.name team, pg.role, g.started_at::date last_game
from players p join player_games pg on pg.player_id = p.id join games g on g.id = pg.game_id join teams t on t.id = pg.team_id
order by p.id, g.started_at desc;

-- The draft with the player and role behind each pick.
create view draft_info as
select d.*, pg.player_id, pg.role from draft_steps d
left join player_games pg on d.kind = 'pick' and pg.game_id = d.game_id and pg.champion_id = d.champion_id;

-- Places on the map picture, 0 to 1 from the top left, the team's own base always at the bottom left:
-- kills made, deaths, Control Wards placed. A death is the same spot as the kill, turned to the other team's view.
create view map_places as
select 'kill' kind, game_id, killer_team_id team_id, killer_id player_id, happened_at, victim_x x, victim_y y from events.kills
union all select 'death', game_id, victim_team_id, victim_id, happened_at,
  ((1 - (1 - victim_y - 506 / 15100.0) * 15100 / 13930) * 13946 / 14990 + 619 / 14990.0)::real,
  (1 - (1 - (victim_x - 619 / 14990.0) * 14990 / 13946) * 13930 / 15100 - 506 / 15100.0)::real from events.kills where victim_x is not null
union all select 'ward', game_id, team_id, player_id, happened_at, x, y from events.control_wards where kind = 'placed';

-- Where every player was, one row per place, every 5 seconds. Dead or unknown moments have no row.
-- x, y: the team's own base at the bottom left. map_x, map_y: the real map, blue at the bottom left (for a replay).
create view movement_points as
select m.game_id, m.minute, m.team_id, m.player_id, m.minute * 60 + (p.i::int - 1) * 5 happened_at, p.x, p.y, tg.side,
  case tg.side when 'blue' then p.x else ((1 - (1 - p.y - 506 / 15100.0) * 15100 / 13930) * 13946 / 14990 + 619 / 14990.0)::real end map_x,
  case tg.side when 'blue' then p.y else (1 - (1 - (p.x - 619 / 14990.0) * 14990 / 13946) * 13930 / 15100 - 506 / 15100.0)::real end map_y
from events.movement m cross join lateral unnest(m.xs, m.ys) with ordinality p(x, y, i)
left join team_games tg on tg.game_id = m.game_id and tg.team_id = m.team_id where p.x is not null;

-- Each team with its latest five players.
create view team_list as
select t.*, x.started_at::date last_game, x.league, x.players
from teams t join lateral (
  select i.started_at, i.league, array(select pl.name from player_games pg join players pl on pl.id = pg.player_id
    where pg.game_id = tg.game_id and pg.team_id = t.id order by pl.name) players
  from team_games tg join game_info i on i.game_id = tg.game_id where tg.team_id = t.id order by i.started_at desc limit 1) x on true;

-- Each tournament with its dates and size, from our games.
create view tournament_list as
select t.*, l.name league, min(g.started_at)::date first_game, max(g.started_at)::date last_game, count(distinct m.id) matches, count(g.id) games
from tournaments t join leagues l on l.id = t.league_id join matches m on m.tournament_id = t.id join games g on g.match_id = m.id
group by t.id, l.name;

-- Every match with names: planned, played and excluded ones. Filter by status.
create view match_list as
select m.id match_id, m.status, m.started_at, l.name league, t.name tournament, t.year, m.stage, m.group_name, m.best_of, m.team_1_id, a.name team_1, m.team_1_score, m.team_2_score, m.team_2_id, b.name team_2, m.excluded_reason
from matches m join tournaments t on t.id = m.tournament_id join leagues l on l.id = t.league_id join teams a on a.id = m.team_1_id join teams b on b.id = m.team_2_id;

-- Who helped whom, with names. Sum kills for a pair, a team, a year.
create view assist_pair_facts as
select h.*, pg.team_id, a.name killer, b.name assister
from assist_pairs h join player_games pg on pg.game_id = h.game_id and pg.player_id = h.killer_id join players a on a.id = h.killer_id join players b on b.id = h.assister_id;
