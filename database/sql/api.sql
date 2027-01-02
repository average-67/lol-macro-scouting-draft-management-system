drop schema if exists api cascade;

create schema api;

create view api.games as
select
  g.id game,
  g.match_id series,
  g.game_number,
  l.name || ' - ' || concat_ws(
    ' ',
    nullif(t.name, l.name),
    case
      when t.slug ~ '-20\d\d$' then t.year
    end
  ) event,
  t.slug event_key,
  l.name league,
  t.year::int season,
  p.game_version patch,
  g.started_at,
  b.slug blue,
  r.slug red,
  case
    when bg.is_winner then b.slug
    else r.slug
  end winner,
  f.slug first_pick_team,
  g.duration_seconds / 60.0::double precision minutes,
  initcap(replace(m.stage, '_', ' ')) stage,
  m.best_of::int,
  g.has_timeline detail
from
  games g
  join matches m on m.id = g.match_id
  join tournaments t on t.id = m.tournament_id
  join leagues l on l.id = t.league_id
  join team_games bg on bg.game_id = g.id
  and bg.side = 'blue'
  join teams b on b.id = bg.team_id
  join teams r on r.id = bg.opponent_id
  left join patches p on p.id = g.patch_id
  left join lateral (
    select
      d.team_id
    from
      draft_steps d
    where
      d.game_id = g.id
      and d.action = 'pick'
    order by
      d.step_number
    limit
      1
  ) d on true
  left join teams f on f.id = d.team_id;

create view api.draft as
select
  d.game_id game,
  d.step_number seq,
  d.action::text kind,
  t.slug team,
  c.name champion,
  case
    when d.step_number <= 12 then 1
    when d.step_number <= 20 then 2
  end phase,
  pg.role::text "role",
  g.started_at,
  g.has_timeline detail
from
  draft_steps d
  join games g on g.id = d.game_id
  join teams t on t.id = d.team_id
  left join champions c on c.id = d.champion_id
  left join player_games pg on d.action = 'pick'
  and pg.game_id = d.game_id
  and pg.champion_id = d.champion_id;

create view api.player_games as
select
  pg.game_id game,
  t.slug team,
  p.slug player,
  p.name,
  c.name champion,
  pg.role::text "role",
  m10.gold gold_10,
  m15.gold gold_15,
  m20.gold gold_20,
  m15.cs / 15 cs_15,
  m10.cs cs_at_10,
  m15.cs cs_at_15,
  m20.cs cs_at_20,
  m10.xp xp_at_10,
  m15.xp xp_at_15,
  m20.xp xp_at_20,
  pg.vision_score,
  pg.wards_destroyed wards_cleared,
  (rw.stats ->> 'damagePercentage')::double precision / 100 damage_share,
  g.started_at,
  tg.is_winner win,
  g.has_timeline detail,
  pg.kills,
  pg.deaths,
  pg.assists,
  tg.kills team_kills,
  pg.lane_cs + pg.jungle_cs cs,
  pg.gold_earned gold,
  pg.damage_dealt damage,
  pg.damage_taken,
  pg.enemy_half_share enemy_half
from
  player_games pg
  join games g on g.id = pg.game_id
  join team_games tg on tg.game_id = pg.game_id
  and tg.team_id = pg.team_id
  join teams t on t.id = pg.team_id
  join players p on p.id = pg.player_id
  join champions c on c.id = pg.champion_id
  left join player_minutes m10 on m10.game_id = pg.game_id
  and m10.player_id = pg.player_id
  and m10.minute = 10
  left join player_minutes m15 on m15.game_id = pg.game_id
  and m15.player_id = pg.player_id
  and m15.minute = 15
  left join player_minutes m20 on m20.game_id = pg.game_id
  and m20.player_id = pg.player_id
  and m20.minute = 20
  left join raw.player_games rw on g.has_timeline
  and rw.game_id = pg.game_id
  and rw.player_id = pg.player_id
where
  p.name !~* 'test';

create view api.takes as
select
  o.game_id game,
  o.happened_at::int t,
  o.kind::text kind,
  t.slug team,
  p.slug player,
  case
    when o.kind = 'plate' then concat(o.lane, o.tower_tier)
    else o.lane::text
  end lane,
  o.dragon_type::text dragon
from
  events.objectives o
  join teams t on t.id = o.team_id
  left join players p on p.id = o.player_id;

create view api.team_games as
with
  epic as (
    select
      game_id,
      team_id,
      kind::text,
      happened_at::int t,
      happened_at - lag(happened_at) over (
        partition by
          game_id,
          team_id
        order by
          happened_at,
          kind,
          event_number
      ) gap,
      lag(kind) over (
        partition by
          game_id,
          team_id
        order by
          happened_at,
          kind,
          event_number
      ) = kind again
    from
      events.objectives
    where
      kind in ('dragon', 'grubs', 'herald', 'baron', 'atakhan')
  ),
  takes as (
    select
      game_id,
      team_id,
      array_agg(
        kind || ':' || t
        order by
          t,
          kind
      ) filter (
        where
          not coalesce(
            again
            and gap <= 90,
            false
          )
      ) objectives
    from
      epic
    group by
      game_id,
      team_id
  ),
  buildings as (
    select
      game_id,
      team_id,
      array_agg(
        lane || tower_tier::text || ':' || happened_at::int
        order by
          happened_at,
          event_number
      ) filter (
        where
          kind = 'tower'
          and tower_tier < 4
      ) towers,
      array_agg(
        concat(lane, tower_tier) || ':' || happened_at::int
        order by
          happened_at,
          event_number
      ) filter (
        where
          kind = 'plate'
      ) plates
    from
      events.objectives
    where
      kind in ('tower', 'plate')
    group by
      game_id,
      team_id
  ),
  firsts as (
    select
      game_id,
      team_id,
      array_agg(kind::text) kinds
    from
      (
        select distinct
          on (game_id, kind) game_id,
          kind,
          team_id
        from
          events.objectives
        order by
          game_id,
          kind,
          event_number
      ) x
    group by
      game_id,
      team_id
  ),
  blood as (
    select distinct
      on (game_id) game_id,
      killer_team_id,
      happened_at::int t
    from
      events.kills
    where
      killer_id is not null
    order by
      game_id,
      event_number
  ),
  wards as (
    select
      game_id,
      team_id,
      count(*) filter (
        where
          action = 'placed'
      ) placed,
      count(*) filter (
        where
          action = 'bought'
      ) bought
    from
      events.control_wards
    group by
      game_id,
      team_id
  ),
  seats as (
    select
      pg.game_id,
      pg.team_id,
      sum(pg.wards_destroyed) wards_cleared,
      sum(pg.vision_score) vision_score,
      case
        when count(m.gold) = count(*) then sum(m.gold)
      end gold_15
    from
      player_games pg
      left join player_minutes m on m.game_id = pg.game_id
      and m.player_id = pg.player_id
      and m.minute = 15
    group by
      pg.game_id,
      pg.team_id
  ),
  jungle as (
    select distinct
      on (m.game_id, m.team_id) m.game_id,
      m.team_id,
      ((1 - m.ys[u.i] - 506 / 15100.0) * 15100 / 13930) > ((m.xs[u.i] - 619 / 14990.0) * 14990 / 13946) top
    from
      events.movement m
      join player_games pg on pg.game_id = m.game_id
      and pg.player_id = m.player_id
      and pg.role = 'jungle'
      cross join generate_series(4, 12) u (i)
    where
      m.minute = 1
      and m.xs[u.i] is not null
    order by
      m.game_id,
      m.team_id,
      abs(60 + (u.i - 1) * 5 - 95),
      u.i
  )
select
  tg.game_id game,
  t.slug team,
  tg.side::text side,
  tg.is_winner win,
  g.started_at,
  g.duration_seconds / 60.0::double precision minutes,
  g.has_timeline detail,
  tg.dragons,
  tg.dragons + o.dragons dragons_total,
  tg.towers tower_count,
  tg.towers + o.towers towers_total,
  coalesce('tower' = any (f.kinds), false) first_tower,
  coalesce('herald' = any (f.kinds), false) first_herald,
  coalesce('dragon' = any (f.kinds), false) first_dragon,
  coalesce('grubs' = any (f.kinds), false) first_grubs,
  coalesce(b.killer_team_id = tg.team_id, false) first_blood,
  coalesce(w.placed, 0) control_wards,
  coalesce(w.bought, 0) wards_bought,
  coalesce(k.objectives, '{}') objectives,
  coalesce(h.towers, '{}') towers,
  coalesce(h.plates, '{}') plates,
  s.gold_15,
  s.wards_cleared,
  s.vision_score,
  j.top jungle_top_start,
  case
    when b.killer_team_id = tg.team_id then b.t
  end first_blood_at
from
  team_games tg
  join games g on g.id = tg.game_id
  join teams t on t.id = tg.team_id
  join team_games o on o.game_id = tg.game_id
  and o.team_id = tg.opponent_id
  left join jungle j on j.game_id = tg.game_id
  and j.team_id = tg.team_id
  left join seats s on s.game_id = tg.game_id
  and s.team_id = tg.team_id
  left join takes k on k.game_id = tg.game_id
  and k.team_id = tg.team_id
  left join buildings h on h.game_id = tg.game_id
  and h.team_id = tg.team_id
  left join firsts f on f.game_id = tg.game_id
  and f.team_id = tg.team_id
  left join blood b on b.game_id = tg.game_id
  left join wards w on w.game_id = tg.game_id
  and w.team_id = tg.team_id;

create view api.record_checks as
select
  tg.game_id game,
  t.slug team,
  (tg.dragons, tg.barons, tg.heralds, tg.grubs) = (
    count(*) filter (where o.kind = 'dragon'),
    count(*) filter (where o.kind = 'baron'),
    count(*) filter (where o.kind = 'herald'),
    count(*) filter (where o.kind = 'grubs')
  ) equal
from
  team_games tg
  join games g on g.id = tg.game_id
  and g.has_timeline
  join teams t on t.id = tg.team_id
  left join events.objectives o on o.game_id = tg.game_id
  and o.team_id = tg.team_id
where
  tg.dragons is not null
group by
  tg.game_id,
  tg.team_id,
  t.slug;

create view api.gold_leads as
select
  pm.game_id game,
  t.slug team,
  pm.minute::int "minute",
  sum(
    case
      when pg.team_id = tg.team_id then pm.gold
      else - pm.gold
    end
  )::int gold_lead
from
  player_minutes pm
  join player_games pg on pg.game_id = pm.game_id
  and pg.player_id = pm.player_id
  join team_games tg on tg.game_id = pm.game_id
  join teams t on t.id = tg.team_id
group by
  1,
  2,
  3
having
  count(pm.gold) = 10;

create view api.teams as
select
  t.slug team,
  t.name,
  t.is_tracked tracked,
  t.short_name tag,
  case
    when t.country_code not in ('ru', 'by') then t.country_code::text
  end country,
  t.region::text region,
  t.main_colour colour
from
  teams t;

create view api.players as
select distinct
  on (lower(p.name)) lower(p.name) player,
  case
    when p.country_code not in ('ru', 'by') then p.country_code::text
  end country,
  p.region::text region
from
  players p
where
  p.region is not null
order by
  lower(p.name),
  p.id;

create view api.ward_places as
select
  w.game_id game,
  w.happened_at::int t,
  t.slug team,
  (w.x - 619 / 14990.0) * 14990 / 13946 x,
  (1 - w.y - 506 / 15100.0) * 15100 / 13930 y,
  case
    when tg.side = 'red' then (1 - (1 - w.y - 506 / 15100.0) * 15100 / 13930) * 13946 / 14990 + 619 / 14990.0
    else w.x
  end map_x,
  case
    when tg.side = 'red' then 1 - (1 - (w.x - 619 / 14990.0) * 14990 / 13946) * 13930 / 15100 - 506 / 15100.0
    else w.y
  end map_y
from
  events.control_wards w
  join teams t on t.id = w.team_id
  left join team_games tg on tg.game_id = w.game_id
  and tg.team_id = w.team_id
where
  w.action = 'placed';

create view api.spots as
select
  m.kind,
  m.game_id game,
  t.slug team,
  tg.side::text side,
  m.happened_at::int t,
  m.x,
  m.y,
  (m.x - 619 / 14990.0) * 14990 / 13946 view_x,
  (1 - m.y - 506 / 15100.0) * 15100 / 13930 view_y
from
  map_places m
  join team_games tg on tg.game_id = m.game_id
  and tg.team_id = m.team_id
  join teams t on t.id = m.team_id
where
  m.x is not null
union all
select
  'jungler',
  m.game_id,
  t.slug,
  tg.side::text,
  m.minute * 60 + (u.i::int - 1) * 5,
  u.x,
  u.y,
  (u.x - 619 / 14990.0) * 14990 / 13946,
  (1 - u.y - 506 / 15100.0) * 15100 / 13930
from
  events.movement m
  join player_games pg on pg.game_id = m.game_id
  and pg.player_id = m.player_id
  and pg.role = 'jungle'
  join team_games tg on tg.game_id = m.game_id
  and tg.team_id = m.team_id
  join teams t on t.id = m.team_id
  cross join lateral unnest(m.xs, m.ys) with ordinality u (x, y, i)
where
  u.x is not null
  and u.i % 3 = 1
union all
select
  'jungler_kill',
  k.game_id,
  t.slug,
  tg.side::text,
  k.happened_at::int,
  k.victim_x,
  k.victim_y,
  (k.victim_x - 619 / 14990.0) * 14990 / 13946,
  (1 - k.victim_y - 506 / 15100.0) * 15100 / 13930
from
  events.kills k
  join player_games pg on pg.game_id = k.game_id
  and pg.team_id = k.killer_team_id
  and pg.role = 'jungle'
  and (
    pg.player_id = k.killer_id
    or pg.player_id = any (k.assister_ids)
  )
  join team_games tg on tg.game_id = k.game_id
  and tg.team_id = k.killer_team_id
  join teams t on t.id = k.killer_team_id
where
  k.victim_x is not null;

create view api.purchases as
select
  e.game_id game,
  p.slug player,
  e.happened_at::int t,
  i.name item,
  i.id::text item_id,
  i.kind::text item_kind
from
  events.items e
  join items i on i.id = e.item_id
  join players p on p.id = e.player_id
where
  e.action = 'bought'
  and i.kind in ('finished', 'boots');

create view api.runes as
select
  pg.game_id game,
  p.slug player,
  r.rune
from
  player_games pg
  join players p on p.id = pg.player_id
  cross join unnest(pg.item_runes) r (rune);

create view api.ultimates as
select
  u.game_id game,
  p.slug player,
  u.happened_at::int t
from
  events.ultimates u
  join players p on p.id = u.player_id;

create view api.level_ups as
select
  l.game_id game,
  p.slug player,
  l.level::int "level",
  l.happened_at::int t
from
  events.level_ups l
  join players p on p.id = l.player_id;

create view api.tactics as
select
  a.game_id game,
  t.slug team,
  a.has_invaded invaded,
  a.early_lane_setup = 'lane swap' lane_swap,
  a.late_moments,
  a.late_moments_together late_together
from
  team_tactics a
  join teams t on t.id = a.team_id;

create view api.barons as
select
  o.game_id game,
  t.slug team,
  count(*)::int barons,
  sum(b.buildings)::int buildings,
  tg.baron_buff_gold gold
from
  events.objectives o
  join teams t on t.id = o.team_id
  join team_games tg on tg.game_id = o.game_id
  and tg.team_id = o.team_id
  cross join lateral (
    select
      count(*) buildings
    from
      events.objectives h
    where
      h.game_id = o.game_id
      and h.team_id = o.team_id
      and h.kind in ('tower', 'inhibitor')
      and h.happened_at between o.happened_at and o.happened_at + 180
  ) b
where
  o.kind = 'baron'
group by
  o.game_id,
  t.slug,
  tg.baron_buff_gold;

create view api.assist_pairs as
select
  a.game_id game,
  t.slug team,
  k.slug killer,
  p.slug assister,
  a.kills::int
from
  assist_pairs a
  join player_games pg on pg.game_id = a.game_id
  and pg.player_id = a.killer_id
  join teams t on t.id = pg.team_id
  join players k on k.id = a.killer_id
  join players p on p.id = a.assister_id;

create view api.kills as
select
  k.game_id game,
  k.happened_at::int t,
  t.slug team,
  p.slug killer,
  v.slug victim,
  array(
    select
      a.slug
    from
      players a
    where
      a.id = any (k.assister_ids)
    order by
      a.slug
  ) assisters,
  case
    when tg.side = 'blue' then k.victim_x
    else (1 - z.y) * 13946 / 14990 + 619 / 14990.0
  end x,
  case
    when tg.side = 'blue' then k.victim_y
    else 1 - (1 - z.x) * 13930 / 15100 - 506 / 15100.0
  end y,
  case
    when z.x < 0.2
    and z.y > 0.35
    or z.y > 0.8
    and z.x < 0.65 then 'top'
    when z.y < 0.2
    and z.x > 0.35
    or z.x > 0.8
    and z.y < 0.65 then 'bot'
    when abs(z.x - z.y) < 0.12 then 'mid'
  end lane,
  case
    when tg.side = 'blue' then k.killer_x
    else (1 - (1 - k.killer_y - 506 / 15100.0) * 15100 / 13930) * 13946 / 14990 + 619 / 14990.0
  end killer_x,
  case
    when tg.side = 'blue' then k.killer_y
    else 1 - (1 - (k.killer_x - 619 / 14990.0) * 14990 / 13946) * 13930 / 15100 - 506 / 15100.0
  end killer_y,
  k.respawn_seconds::int back_s
from
  events.kills k
  join team_games tg on tg.game_id = k.game_id
  and tg.team_id = k.killer_team_id
  join teams t on t.id = k.killer_team_id
  join players v on v.id = k.victim_id
  left join players p on p.id = k.killer_id
  cross join lateral (
    select
      (k.victim_x - 619 / 14990.0) * 14990 / 13946 x,
      (1 - k.victim_y - 506 / 15100.0) * 15100 / 13930 y
  ) z;

create view api.movement as
select
  m.game_id game,
  t.slug team,
  p.slug player,
  m.happened_at t,
  m.map_x x,
  m.map_y y
from
  movement_points m
  join teams t on t.id = m.team_id
  join players p on p.id = m.player_id
where
  m.x is not null
  and m.happened_at % 15 = 0;

create view api.planned as
select
  m.started_at,
  l.name league,
  a.slug team_1,
  a.name team_1_name,
  b.slug team_2,
  b.name team_2_name,
  m.best_of::int
from
  matches m
  join tournaments t on t.id = m.tournament_id
  join leagues l on l.id = t.league_id
  join teams a on a.id = m.team_1_id
  join teams b on b.id = m.team_2_id
where
  m.status = 'planned';

create view api.versions as
select
  (
    select
      max(id)
    from
      data_loading.load_logs
    where
      status = 'completed'
  )
load,
(
  select
    max(id)
  from
    data_loading.evaluations
) evaluation;
