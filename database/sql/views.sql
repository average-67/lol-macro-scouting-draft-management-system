create or replace function is_one_group (xs double precision[], ys double precision[], far double precision) returns boolean language plpgsql immutable parallel safe as $$
declare
  n int := cardinality(xs);
  seen boolean[] := array_fill(false, array[n]);
  todo int[] := array[1];
  found int := 1;
  a int;
begin
  seen[1] := true;
  while cardinality(todo) > 0 loop
    a := todo[1];
    todo := todo[2:];
    for b in 1..n loop
      if not seen[b] and (xs[a] - xs[b]) ^ 2 + (ys[a] - ys[b]) ^ 2 <= far ^ 2 then
        seen[b] := true;
        found := found + 1;
        todo := todo || b;
      end if;
    end loop;
  end loop;
  return found = n;
end $$;

create view game_info as
select
  g.id game_id,
  g.match_id,
  g.game_number,
  g.started_at,
  g.duration_seconds,
  g.source,
  g.has_timeline,
  (g.started_at at time zone 'UTC')::date not between '2026-01-01' and '2026-06-30' has_all_wards,
  g.patch_id,
  p.name patch,
  m.stage,
  m.group_name,
  m.best_of,
  m.tournament_id,
  t.name tournament,
  t.year,
  t.tier,
  t.tier_type,
  t.league_id,
  l.name league,
  l.is_international
from
  games g
  left join patches p on p.id = g.patch_id
  left join matches m on m.id = g.match_id
  left join tournaments t on t.id = m.tournament_id
  left join leagues l on l.id = t.league_id;

create view team_game_facts as
select
  tg.*,
  t.name team,
  o.name opponent,
  i.match_id,
  i.game_number,
  i.started_at,
  i.duration_seconds,
  i.source,
  i.has_timeline,
  i.has_all_wards,
  i.patch_id,
  i.patch,
  i.stage,
  i.group_name,
  i.best_of,
  i.tournament_id,
  i.tournament,
  i.year,
  i.tier,
  i.tier_type,
  i.league_id,
  i.league,
  i.is_international
from
  team_games tg
  left join game_info i on i.game_id = tg.game_id
  left join teams t on t.id = tg.team_id
  left join teams o on o.id = tg.opponent_id;

create view player_game_facts as
select
  pg.*,
  p.name player,
  c.name champion,
  t.name team,
  o.name opponent,
  tg.opponent_id,
  tg.side,
  tg.is_winner,
  tg.kills team_kills,
  pg.damage_dealt::real / nullif(
    (
      select
        sum(m.damage_dealt)
      from
        player_games m
      where
        m.game_id = pg.game_id
        and m.team_id = pg.team_id
    ),
    0
  ) damage_share,
  i.match_id,
  i.game_number,
  i.started_at,
  i.duration_seconds,
  i.source,
  i.has_timeline,
  i.has_all_wards,
  i.patch_id,
  i.patch,
  i.stage,
  i.group_name,
  i.best_of,
  i.tournament_id,
  i.tournament,
  i.year,
  i.tier,
  i.tier_type,
  i.league_id,
  i.league,
  i.is_international
from
  player_games pg
  left join team_games tg on tg.game_id = pg.game_id
  and tg.team_id = pg.team_id
  left join game_info i on i.game_id = pg.game_id
  left join players p on p.id = pg.player_id
  left join champions c on c.id = pg.champion_id
  left join teams t on t.id = pg.team_id
  left join teams o on o.id = tg.opponent_id;

create view team_firsts as
select
  tg.game_id,
  tg.team_id,
  x.kind,
  x.team_id = tg.team_id is_first,
  x.happened_at,
  x.player_id
from
  team_games tg
  cross join lateral (
    (
      select
        'kill' kind,
        k.killer_team_id team_id,
        k.happened_at,
        k.killer_id player_id
      from
        events.kills k
      where
        k.game_id = tg.game_id
        and k.killer_id is not null
      order by
        k.event_number
      limit
        1
    )
    union all
    (
      select distinct
        on (o.kind) o.kind::text,
        o.team_id,
        o.happened_at,
        o.player_id
      from
        events.objectives o
      where
        o.game_id = tg.game_id
      order by
        o.kind,
        o.event_number
    )
  ) x;

create view player_minute_facts as
select
  pm.*,
  pg.team_id,
  pg.role,
  pm.gold - om.gold gold_lead,
  pm.xp - om.xp xp_lead,
  pm.cs - om.cs cs_lead,
  (
    select
      1 + count(*)
    from
      events.level_ups l
    where
      l.game_id = pm.game_id
      and l.player_id = pm.player_id
      and l.happened_at < pm.minute * 60
  )::smallint "level",
  (
    select
      count(*)
    from
      events.kills k
    where
      k.game_id = pm.game_id
      and k.killer_id = pm.player_id
      and k.happened_at < pm.minute * 60
  )::smallint kills,
  (
    select
      count(*)
    from
      events.kills k
    where
      k.game_id = pm.game_id
      and k.victim_id = pm.player_id
      and k.happened_at < pm.minute * 60
  )::smallint deaths,
  (
    select
      count(*)
    from
      events.kills k
    where
      k.game_id = pm.game_id
      and pm.player_id = any (k.assister_ids)
      and k.happened_at < pm.minute * 60
  )::smallint assists
from
  player_minutes pm
  left join player_games pg on pg.game_id = pm.game_id
  and pg.player_id = pm.player_id
  left join team_games tg on tg.game_id = pg.game_id
  and tg.team_id = pg.team_id
  left join player_games og on og.game_id = pg.game_id
  and og.team_id = tg.opponent_id
  and og.role = pg.role
  left join player_minutes om on om.game_id = pm.game_id
  and om.player_id = og.player_id
  and om.minute = pm.minute;

create view team_minutes as
select
  tg.game_id,
  tg.team_id,
  n.minute::smallint "minute",
  (
    select
      case
        when count(pm.gold) = 10 then sum(
          case
            when pg.team_id = tg.team_id then pm.gold
            else - pm.gold
          end
        )
      end
    from
      player_games pg
      join player_minutes pm on pm.game_id = pg.game_id
      and pm.player_id = pg.player_id
    where
      pg.game_id = tg.game_id
      and pm.minute = n.minute
  )::int gold_lead,
  (
    select
      count(*)
    from
      events.kills k
    where
      k.game_id = tg.game_id
      and k.killer_team_id = tg.team_id
      and k.happened_at < n.minute * 60
  )::smallint kills,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'tower'
      and o.happened_at < n.minute * 60
  )::smallint towers,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'plate'
      and o.happened_at < n.minute * 60
  )::smallint plates,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'inhibitor'
      and o.happened_at < n.minute * 60
  )::smallint inhibitors,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'dragon'
      and o.happened_at < n.minute * 60
  )::smallint dragons,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'grubs'
      and o.happened_at < n.minute * 60
  )::smallint grubs,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'herald'
      and o.happened_at < n.minute * 60
  )::smallint heralds,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'baron'
      and o.happened_at < n.minute * 60
  )::smallint barons,
  (
    select
      count(*)
    from
      events.objectives o
    where
      o.game_id = tg.game_id
      and o.team_id = tg.team_id
      and o.kind = 'atakhan'
      and o.happened_at < n.minute * 60
  )::smallint atakhans
from
  team_games tg
  join games g on g.id = tg.game_id
  and g.has_timeline
  cross join lateral generate_series(1, g.duration_seconds / 60) n (minute);

create view team_tactics as
select
  tg.game_id,
  tg.team_id,
  (
    select
      case
        when p.y > p.x then 'top'
        else 'bot'
      end::lane
    from
      (
        select
          m.player_id,
          m.minute * 60 + (u.i::int - 1) * 5 t,
          ((u.x - 619 / 14990.0) * 14990 / 13946) x,
          ((1 - u.y - 506 / 15100.0) * 15100 / 13930) y
        from
          events.movement m
          cross join lateral unnest(m.xs, m.ys) with ordinality u (x, y, i)
          join player_games j on j.game_id = m.game_id
          and j.player_id = m.player_id
          and j.role = 'jungle'
        where
          m.game_id = tg.game_id
          and m.team_id = tg.team_id
          and m.minute = 1
          and u.x is not null
      ) p
    where
      p.t between 75 and 115
    order by
      abs(p.t - 95),
      p.t
    limit
      1
  ) jungle_start,
  (
    select
      coalesce(
        bool_or(
          (p.x + p.y) / 2 > 0.55
          and greatest(p.x, p.y) < 0.85
          and abs(p.x - p.y) > 0.12
        ),
        false
      )
    from
      (
        select
          m.player_id,
          m.minute * 60 + (u.i::int - 1) * 5 t,
          ((u.x - 619 / 14990.0) * 14990 / 13946) x,
          ((1 - u.y - 506 / 15100.0) * 15100 / 13930) y
        from
          events.movement m
          cross join lateral unnest(m.xs, m.ys) with ordinality u (x, y, i)
        where
          m.game_id = tg.game_id
          and m.team_id = tg.team_id
          and m.minute <= 1
          and u.x is not null
      ) p
    where
      p.t > 20
      and p.t <= case
        when g.started_at < '2026-01-01 00:00+00' then 90
        else 55
      end
  ) has_invaded,
  (
    select
      case
        when s.top + s.bot = 0 then null
        when s.top = 1
        and s.bot >= 1 then 'standard'
        when s.top >= 2
        and s.bot <= 1 then 'lane swap'
        else 'other'
      end::lane_setup
    from
      (
        select
          count(*) filter (
            where
              l.top >= l.bot
              and l.top > 0
              and l.top >= l.seen * 0.5
          ) top,
          count(*) filter (
            where
              l.bot > l.top
              and l.bot >= l.seen * 0.5
          ) bot
        from
          (
            select
              count(*) filter (
                where
                  (
                    p.x < 0.2
                    and p.y > 0.35
                  )
                  or (
                    p.y > 0.8
                    and p.x < 0.65
                  )
              ) top,
              count(*) filter (
                where
                  (
                    p.y < 0.2
                    and p.x > 0.35
                  )
                  or (
                    p.x > 0.8
                    and p.y < 0.65
                  )
              ) bot,
              count(*) seen
            from
              (
                select
                  m.player_id,
                  m.minute * 60 + (u.i::int - 1) * 5 t,
                  ((u.x - 619 / 14990.0) * 14990 / 13946) x,
                  ((1 - u.y - 506 / 15100.0) * 15100 / 13930) y
                from
                  events.movement m
                  cross join lateral unnest(m.xs, m.ys) with ordinality u (x, y, i)
                where
                  m.game_id = tg.game_id
                  and m.team_id = tg.team_id
                  and m.minute between 1 and 3
                  and u.x is not null
              ) p
            where
              p.t between 100 and 180
            group by
              p.player_id
          ) l
      ) s
  ) early_lane_setup,
  late.moments late_moments,
  late.together late_moments_together
from
  team_games tg
  join games g on g.id = tg.game_id
  and g.has_timeline
  left join lateral (
    select
      count(*)::smallint moments,
      count(*) filter (
        where
          is_one_group (q.xs, q.ys, 0.3229)
      )::smallint together
    from
      (
        select
          array_agg(p.x) xs,
          array_agg(p.y) ys
        from
          (
            select
              m.player_id,
              m.minute * 60 + (u.i::int - 1) * 5 t,
              ((u.x - 619 / 14990.0) * 14990 / 13946) x,
              ((1 - u.y - 506 / 15100.0) * 15100 / 13930) y
            from
              events.movement m
              cross join lateral unnest(m.xs, m.ys) with ordinality u (x, y, i)
            where
              m.game_id = tg.game_id
              and m.team_id = tg.team_id
              and m.minute >= 20
              and u.x is not null
          ) p
        where
          p.t % 15 = 0
          and p.x ^ 2 + p.y ^ 2 > 0.2511 ^ 2
        group by
          p.t
        having
          count(*) >= 4
      ) q
  ) late on true;

create view objective_facts as
select
  o.*,
  row_number() over (
    partition by
      o.game_id,
      o.kind
    order by
      o.event_number
  )::smallint number_of_kind
from
  events.objectives o;

create view item_facts as
select
  e.*,
  i.name item,
  i.kind item_kind,
  case
    when e.action = 'bought'
    and i.kind in ('finished', 'boots')
    and not exists (
      select
      from
        events.items b
      where
        b.game_id = e.game_id
        and b.player_id = e.player_id
        and b.event_number < e.event_number
        and b.item_id = e.item_id
        and b.action = 'bought'
    ) then (
      select
        1 + count(distinct b.item_id)
      from
        events.items b
        join items k on k.id = b.item_id
        and k.kind in ('finished', 'boots')
      where
        b.game_id = e.game_id
        and b.player_id = e.player_id
        and b.event_number < e.event_number
        and b.action = 'bought'
    )
  end::smallint build_order
from
  events.items e
  left join items i on i.id = e.item_id;

create view rosters as
select
  pg.team_id,
  pg.player_id,
  pg.role,
  count(*) games,
  min(g.started_at)::date first_game,
  max(g.started_at)::date last_game
from
  player_games pg
  join games g on g.id = pg.game_id
where
  pg.role is not null
group by
  1,
  2,
  3;

create view player_list as
select distinct
  on (p.id) p.*,
  pg.team_id,
  t.name team,
  pg.role,
  g.started_at::date last_game
from
  players p
  join player_games pg on pg.player_id = p.id
  join games g on g.id = pg.game_id
  join teams t on t.id = pg.team_id
order by
  p.id,
  g.started_at desc;

create view draft_info as
select
  d.*,
  pg.player_id,
  pg.role
from
  draft_steps d
  left join player_games pg on d.action = 'pick'
  and pg.game_id = d.game_id
  and pg.champion_id = d.champion_id;

create view map_places as
select
  'kill' kind,
  game_id,
  killer_team_id team_id,
  killer_id player_id,
  happened_at,
  victim_x x,
  victim_y y
from
  events.kills
union all
select
  'death',
  game_id,
  victim_team_id,
  victim_id,
  happened_at,
  ((1 - (1 - victim_y - 506 / 15100.0) * 15100 / 13930) * 13946 / 14990 + 619 / 14990.0)::real,
  (1 - (1 - (victim_x - 619 / 14990.0) * 14990 / 13946) * 13930 / 15100 - 506 / 15100.0)::real
from
  events.kills
where
  victim_x is not null
union all
select
  'ward',
  game_id,
  team_id,
  player_id,
  happened_at,
  x,
  y
from
  events.control_wards
where
  action = 'placed';

create view movement_points as
select
  m.game_id,
  m.minute,
  m.team_id,
  m.player_id,
  m.minute * 60 + (p.i::int - 1) * 5 happened_at,
  p.x,
  p.y,
  tg.side,
  case tg.side
    when 'blue' then p.x
    else ((1 - (1 - p.y - 506 / 15100.0) * 15100 / 13930) * 13946 / 14990 + 619 / 14990.0)::real
  end map_x,
  case tg.side
    when 'blue' then p.y
    else (1 - (1 - (p.x - 619 / 14990.0) * 14990 / 13946) * 13930 / 15100 - 506 / 15100.0)::real
  end map_y
from
  events.movement m
  cross join lateral unnest(m.xs, m.ys) with ordinality p (x, y, i)
  left join team_games tg on tg.game_id = m.game_id
  and tg.team_id = m.team_id
where
  p.x is not null;

create view team_list as
select
  t.*,
  x.started_at::date last_game,
  x.league,
  x.players
from
  teams t
  join lateral (
    select
      i.started_at,
      i.league,
      array(
        select
          pl.name
        from
          player_games pg
          join players pl on pl.id = pg.player_id
        where
          pg.game_id = tg.game_id
          and pg.team_id = t.id
        order by
          pl.name
      ) players
    from
      team_games tg
      join game_info i on i.game_id = tg.game_id
    where
      tg.team_id = t.id
    order by
      i.started_at desc
    limit
      1
  ) x on true;

create view tournament_list as
select
  t.*,
  l.name league,
  min(g.started_at)::date first_game,
  max(g.started_at)::date last_game,
  count(distinct m.id) matches,
  count(g.id) games
from
  tournaments t
  join leagues l on l.id = t.league_id
  join matches m on m.tournament_id = t.id
  join games g on g.match_id = m.id
group by
  t.id,
  l.name;

create view match_list as
select
  m.id match_id,
  m.status,
  m.started_at,
  l.name league,
  t.name tournament,
  t.year,
  m.stage,
  m.group_name,
  m.best_of,
  m.team_1_id,
  a.name team_1,
  m.team_1_score,
  m.team_2_score,
  m.team_2_id,
  b.name team_2,
  m.excluded_reason
from
  matches m
  join tournaments t on t.id = m.tournament_id
  join leagues l on l.id = t.league_id
  join teams a on a.id = m.team_1_id
  join teams b on b.id = m.team_2_id;

create view assist_pair_facts as
select
  h.*,
  pg.team_id,
  a.name killer,
  b.name assister
from
  assist_pairs h
  join player_games pg on pg.game_id = h.game_id
  and pg.player_id = h.killer_id
  join players a on a.id = h.killer_id
  join players b on b.id = h.assister_id;
