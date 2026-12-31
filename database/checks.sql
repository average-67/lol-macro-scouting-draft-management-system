select
  'games without exactly two teams' as test,
  count(*) wrong
from
  (
    select
      g.id
    from
      games g
      left join team_games t on t.game_id = g.id
    group by
      1
    having
      count(t.*) <> 2
  ) x
union all
select
  'games without a winner',
  count(*)
from
  games g
where
  not exists (
    select
    from
      team_games t
    where
      t.game_id = g.id
      and is_winner
  )
union all
select
  'hackathon games without ten players',
  count(*)
from
  (
    select
      g.id
    from
      games g
      left join player_games p on p.game_id = g.id
    where
      has_timeline
    group by
      1
    having
      count(p.*) <> 10
  ) x
union all
select
  'teams of a game that are not in its match',
  count(*)
from
  team_games tg
  join games g on g.id = tg.game_id
  join matches m on m.id = g.match_id
where
  tg.team_id not in (m.team_1_id, m.team_2_id)
union all
select
  'matches with a gap in game numbers',
  count(*)
from
  (
    select
      match_id
    from
      games
    group by
      1
    having
      max(game_number) <> count(*)
  ) x
union all
select
  'matches whose status does not fit their games',
  count(*)
from
  matches m
where
  (status = 'played') <> exists (
    select
    from
      games g
    where
      g.match_id = m.id
  )
union all
select
  'scores that differ from the games won',
  count(*)
from
  (
    select
      m.team_1_score,
      m.team_2_score,
      count(*) filter (
        where
          t.team_id = m.team_1_id
      ) a,
      count(*) filter (
        where
          t.team_id = m.team_2_id
      ) b
    from
      matches m
      join games g on g.match_id = m.id
      join team_games t on t.game_id = g.id
      and t.is_winner
    group by
      m.id
  ) x
where
  (team_1_score, team_2_score) is distinct from (a, b)
union all
select
  'killers or victims in the wrong team',
  count(*)
from
  events.kills k
  left join player_games a on a.game_id = k.game_id
  and a.player_id = k.killer_id
  join player_games b on b.game_id = k.game_id
  and b.player_id = k.victim_id
where
  a.team_id <> k.killer_team_id
  or b.team_id <> k.victim_team_id
union all
select
  'movement in the wrong team',
  count(*)
from
  (
    select distinct
      game_id,
      player_id,
      team_id
    from
      events.movement
  ) m
  join player_games p using (game_id, player_id)
where
  p.team_id <> m.team_id
union all
select
  'hackathon games without movement of ten players',
  count(*)
from
  (
    select
      g.id
    from
      games g
      left join (
        select distinct
          game_id,
          player_id
        from
          events.movement
      ) m on m.game_id = g.id
    where
      has_timeline
    group by
      1
    having
      count(m.*) <> 10
  ) x
union all
select
  'pairs of players in two teams, more than 1 in 1000 (Renata''s ultimate makes enemies help, so a few are right)',
  greatest(
    count(*) - (
      select
        count(*)
      from
        assist_pairs
    ) / 1000,
    0
  )
from
  assist_pairs h
  join player_games a on a.game_id = h.game_id
  and a.player_id = h.killer_id
  join player_games b on b.game_id = h.game_id
  and b.player_id = h.assister_id
where
  a.team_id <> b.team_id
union all
select
  'hackathon games without 20 draft steps',
  count(*)
from
  (
    select
      g.id
    from
      games g
      left join draft_steps d on d.game_id = g.id
    where
      has_timeline
    group by
      1
    having
      count(d.*) <> 20
  ) x
union all
select
  'picks without their player (hackathon games)',
  count(*)
from
  draft_info d
  join games g on g.id = d.game_id
where
  action = 'pick'
  and has_timeline
  and player_id is null
union all
select
  'hackathon games with missing numbers',
  count(*)
from
  team_games t
  join games g on g.id = t.game_id
where
  has_timeline
  and num_nulls (dragons, towers, barons) > 0
union all
select
  'open access games with numbers they cannot have',
  count(*)
from
  player_games p
  join games g on g.id = p.game_id
where
  not has_timeline
  and item_runes is not null
union all
select
  'team totals that differ from the events',
  count(*)
from
  (
    select
      t.dragons,
      t.towers,
      t.atakhans,
      count(o.*) filter (
        where
          o.kind = 'dragon'
      ) a,
      count(o.*) filter (
        where
          o.kind = 'tower'
      ) b,
      count(o.*) filter (
        where
          o.kind = 'atakhan'
      ) c
    from
      team_games t
      join games g on g.id = t.game_id
      and has_timeline
      left join events.objectives o on o.game_id = t.game_id
      and o.team_id = t.team_id
    group by
      t.game_id,
      t.team_id
  ) x
where
  (dragons, towers, atakhans) is distinct from (a, b, c)
union all
select
  'kills that differ from the kill list',
  count(*)
from
  (
    select
      p.kills,
      count(k.*) n
    from
      player_games p
      join games g on g.id = p.game_id
      and has_timeline
      left join events.kills k on k.game_id = p.game_id
      and k.killer_id = p.player_id
    group by
      p.game_id,
      p.player_id
  ) x
where
  kills <> n
union all
select
  'deaths that are not in the kill list, more than 5',
  greatest(
    sum(p.deaths) - (
      select
        count(*)
      from
        events.kills
    ) - 5,
    0
  )
from
  player_games p
  join games g on g.id = p.game_id
where
  has_timeline
union all
select
  'assists that differ from the pairs (hackathon games)',
  count(*)
from
  (
    select
      p.assists,
      coalesce(sum(h.kills), 0) n
    from
      player_games p
      join games g on g.id = p.game_id
      and has_timeline
      left join assist_pairs h on h.game_id = p.game_id
      and h.assister_id = p.player_id
    group by
      p.game_id,
      p.player_id
  ) x
where
  assists <> n
union all
select
  'player minutes that go back',
  count(*)
from
  (
    select
      xp,
      lag(xp) over (
        partition by
          game_id,
          player_id
        order by
          minute
      ) before
    from
      player_minutes
  ) x
where
  xp < before - 1
union all
select
  'objectives or movement after the end of the game',
  (
    select
      count(*)
    from
      events.objectives o
      join games g on g.id = o.game_id
    where
      o.happened_at > g.duration_seconds + 5
  ) + (
    select
      count(*)
    from
      events.movement m
      join games g on g.id = m.game_id
    where
      m.minute * 60 > g.duration_seconds + 5
  )
union all
select
  'players without their champion or kills',
  count(*)
from
  player_games
where
  champion_id is null
  or kills is null
