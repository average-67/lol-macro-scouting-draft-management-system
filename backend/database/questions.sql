-- What a team page asks, one question per widget. :team and :year are filled in; year 0 means all years.

-- name: Overview
select count(*) games, count(*) filter (where is_winner) wins, round(avg(duration_seconds)) duration_seconds, round(avg((select m.kills from team_minutes m where m.game_id = f.game_id and m.team_id = f.team_id and m.minute = 10)), 1) kills_at_10,
  
  round(avg(dragons), 2) dragons, round(avg(barons), 2) barons
from team_game_facts f where team = :team and (:year = 0 or year = :year);

-- name: Who gets the first one, and when
select x.kind, count(*) games, count(*) filter (where x.is_first) first, count(*) filter (where x.is_first and f.is_winner) first_and_won, round(avg(x.happened_at)) happened_at
from team_game_facts f join team_firsts x on x.game_id = f.game_id and x.team_id = f.team_id where f.team = :team and (:year = 0 or f.year = :year) group by 1 order by games desc, 1;

-- name: Latest games
select started_at::date as day, league, tournament, opponent, side, is_winner, duration_seconds, patch, dragons, barons from team_game_facts
where team = :team and (:year = 0 or year = :year) order by started_at desc limit 20;

-- name: Players
select player, role, count(*) games, count(*) filter (where is_winner) wins, round(avg(kills), 1) kills, round(avg(deaths), 1) deaths, round(avg(assists), 1) assists,
  round(avg(gold_earned * 60.0 / duration_seconds)) gold_per_minute, round(avg(damage_share)::numeric, 3) damage_share, round(avg((select l.happened_at from events.level_ups l where l.game_id = f.game_id and l.player_id = f.player_id and l.level = 6))) level_6_at
from player_game_facts f where team = :team and (:year = 0 or year = :year) group by 1, 2 order by games desc;

-- name: Champions of each player
select player, role, champion, count(*) games, count(*) filter (where is_winner) wins, round(avg(kills), 1) kills, round(avg(deaths), 1) deaths, round(avg(assists), 1) assists
from player_game_facts where team = :team and (:year = 0 or year = :year) group by 1, 2, 3 order by role, games desc;

-- name: Bans by and against
select c.name champion, d.team_id = t.id by_them, d.step_number, count(*) games from teams t join team_game_facts f on f.team_id = t.id
join draft_steps d on d.game_id = f.game_id and d.kind = 'ban' join champions c on c.id = d.champion_id
where t.name = :team and (:year = 0 or f.year = :year) group by 1, 2, 3 order by games desc;

-- name: First picks
select c.name champion, count(*) games, count(*) filter (where f.is_winner) wins from team_game_facts f join draft_steps d on d.game_id = f.game_id and d.team_id = f.team_id and d.kind = 'pick'
join champions c on c.id = d.champion_id where f.team = :team and (:year = 0 or f.year = :year) and d.step_number in (7, 8, 9) group by 1 order by games desc;

-- name: Gold lead by minute
select m.minute, count(*) games, round(avg(m.gold_lead)) gold_lead, round(avg(m.gold_lead) filter (where f.is_winner)) when_won, round(avg(m.gold_lead) filter (where not f.is_winner)) when_lost
from team_game_facts f join team_minutes m on m.game_id = f.game_id and m.team_id = f.team_id
where f.team = :team and (:year = 0 or f.year = :year) and m.minute <= 40 group by 1 order by 1;

-- name: What the team has at every fifth minute
select m.minute, count(*) games, round(avg(m.kills), 1) kills, round(avg(m.towers), 1) towers, round(avg(m.dragons), 1) dragons, round(avg(m.grubs), 1) grubs, round(avg(m.barons), 2) barons
from team_game_facts f join team_minutes m on m.game_id = f.game_id and m.team_id = f.team_id where f.team = :team and (:year = 0 or f.year = :year) and m.minute in (5, 10, 15, 20, 25, 30) group by 1 order by 1;

-- name: Lane leads
select f.player, f.role, m.minute, count(*) games, round(avg(m.gold_lead)) gold, round(avg(m.xp_lead)) xp, round(avg(m.cs_lead)::numeric, 1) cs
from player_game_facts f join player_minutes m on m.game_id = f.game_id and m.player_id = f.player_id
where f.team = :team and (:year = 0 or f.year = :year) and m.minute in (10, 15, 20) group by 1, 2, 3 order by 2, 1, 3;

-- name: Objectives
select o.kind, o.team_id = f.team_id by_them, count(*) taken, count(distinct f.game_id) games, round(avg(o.happened_at)) happened_at
from team_game_facts f join events.objectives o on o.game_id = f.game_id where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2 order by 1, 2;

-- name: Control Wards on the map
select case when w.happened_at < 840 then 'early' when w.happened_at < 1500 then 'middle' else 'late' end part, least(floor(w.x * 10), 9) square_x, least(floor(w.y * 10), 9) square_y, count(*) wards, count(distinct f.game_id) games
from team_game_facts f join events.control_wards w on w.game_id = f.game_id and w.team_id = f.team_id and w.kind = 'placed'
where f.team = :team and (:year = 0 or f.year = :year) and f.has_all_wards group by 1, 2, 3;

-- name: Kills on the map
select case when k.happened_at < 840 then 'early' when k.happened_at < 1500 then 'middle' else 'late' end part, least(floor(k.victim_x * 5), 4) square_x, least(floor(k.victim_y * 5), 4) square_y, count(*) kills, count(distinct f.game_id) games
from team_game_facts f join events.kills k on k.game_id = f.game_id and k.killer_team_id = f.team_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3;

-- name: Items of each player
select f.player, f.champion, i.name item, e.build_order, count(*) games, round(avg(e.happened_at)) happened_at from player_game_facts f
join events.items e on e.game_id = f.game_id and e.player_id = f.player_id join items i on i.id = e.item_id
where f.team = :team and (:year = 0 or f.year = :year) and e.build_order <= 3 group by 1, 2, 3, 4 order by games desc limit 100;

-- name: One game, everything for the replay
select (select json_agg(x order by step_number) from draft_steps x where x.game_id = g.id) draft, (select json_agg(x order by event_number) from events.kills x where x.game_id = g.id) kills,
  (select json_agg(x order by event_number) from events.objectives x where x.game_id = g.id) objectives, (select json_agg(x) from team_minutes x where x.game_id = g.id) gold,
  (select json_agg(x) from player_games x where x.game_id = g.id) players
from games g where g.id = (select game_id from team_game_facts where team = :team and (:year = 0 or year = :year) and has_timeline order by started_at desc limit 1);

-- name: All teams compared
select team, count(*) games, avg(is_winner::int)::real win_rate, avg(f.dragons)::real dragons, avg(m.kills)::real kills_at_10, avg(b.is_first::int)::real first_blood, avg(w.is_first::int)::real first_tower
from team_game_facts f left join team_minutes m on m.game_id = f.game_id and m.team_id = f.team_id and m.minute = 10 left join team_firsts b on b.game_id = f.game_id and b.team_id = f.team_id and b.kind = 'kill' left join team_firsts w on w.game_id = f.game_id and w.team_id = f.team_id and w.kind = 'tower' where (:year = 0 or year = :year) group by 1 having count(*) >= 10 order by win_rate desc;

-- name: All champions, picks and bans
select c.name, d.kind, count(*) games, count(*) filter (where f.is_winner) wins from draft_steps d join champions c on c.id = d.champion_id
join team_game_facts f on f.game_id = d.game_id and f.team_id = d.team_id where (:year = 0 or f.year = :year) group by 1, 2 order by games desc;

-- name: Movement: where each player is before 14:00
select pl.name player, least(floor(p.x * 20), 19) square_x, least(floor(p.y * 20), 19) square_y, count(*) places, count(distinct p.game_id) games from team_game_facts f
join movement_points p on p.game_id = f.game_id and p.team_id = f.team_id and p.minute between 2 and 13 join players pl on pl.id = p.player_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2, 3;

-- name: Movement of one game, for the replay
select m.minute, m.player_id, m.team_id, m.xs, m.ys from events.movement m
where m.game_id = (select game_id from team_game_facts where team = :team and (:year = 0 or year = :year) and has_timeline order by started_at desc limit 1);

-- name: After a Baron
select count(*) barons, count(distinct f.game_id) games, count(distinct f.game_id) filter (where f.is_winner) wins, round(avg(f.baron_buff_gold)) gold_per_game
from team_game_facts f join events.objectives o on o.game_id = f.game_id and o.team_id = f.team_id and o.kind = 'baron' where f.team = :team and (:year = 0 or f.year = :year);

-- name: Who helps whom
select p.killer, p.assister, sum(p.kills) kills, count(*) games from team_game_facts f join assist_pair_facts p on p.game_id = f.game_id and p.team_id = f.team_id
where f.team = :team and (:year = 0 or f.year = :year) group by 1, 2 order by kills desc limit 40;

-- name: Upcoming matches
select started_at, league, tournament, stage, group_name, best_of, team_1, team_2 from match_list where status = 'planned' and :team in (team_1, team_2) and (:year = 0 or year >= :year) order by started_at limit 20;

-- name: Matches we do not count, and why
select started_at::date as day, league, tournament, team_1, team_1_score, team_2_score, team_2, excluded_reason from match_list where status = 'excluded' and :team in (team_1, team_2) and (:year = 0 or year = :year) order by started_at desc;
