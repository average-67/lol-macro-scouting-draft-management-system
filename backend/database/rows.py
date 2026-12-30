"""Lookout: which column of PostgreSQL comes from where.

To add a column: `uv run alembic revision -m "what it is"`, write the change in the new file, then add `... as <column>` to its table below.
The loader matches columns by name; the next update fills it for every game.
"""

import json, re
from urllib.request import urlopen

from config import ROOT, SINCE
from pg import psql
from stage import Stage, places, slug

RIOT = ROOT / "assets/dist-avif/lol/16.24.1/data/en_US/championFull.json"
# the feed counts places from fountain to fountain; on the map picture that is offset + scale (the app's core/maps.py)
AX, SX, AY, SY = 619 / 14990, 13946 / 14990, 506 / 15100, 13930 / 15100
# the reader's word for an objective -> our column in team_minutes
SO_FAR = {
    "tower": "towers",
    "plate": "plates",
    "inhibitor": "inhibitors",
    "dragon": "dragons",
    "grubs": "grubs",
    "herald": "heralds",
    "baron": "barons",
    "atakhan": "atakhans",
}
INTERNATIONAL = ("Worlds", "MSI", "First Stand", "Americas Cup", "LTA Cross-Conference")
# league -> tier as on Liquipedia, region
LEAGUES = {
    "Worlds": ("S", None),
    "MSI": ("S", None),
    "First Stand": ("S", None),
    "Americas Cup": ("S", None),
    "LTA Cross-Conference": ("S", None),
    "DCGI": ("S", "China"),
    "LCS": ("S", "North America"),
    "LCK": ("S", "Korea"),
    "LEC": ("S", "Europe"),
    "CBLOL": ("S", "Brazil"),
    "LTA North": ("S", "North America"),
    "LTA South": ("S", "Brazil"),
    "NACL": ("A", "North America"),
    "LCS Challengers": ("A", "North America"),
    "LLA": ("A", "Latin America"),
    "LRN": ("A", "Latin America"),
    "EMEA Masters": ("A", "Europe"),
    "KeSPA Cup": ("A", "Korea"),
    "Circuito Desafiante": ("A", "Brazil"),
    "LPL": ("S", "China"),
    "LCP": ("S", "Asia-Pacific"),
    "LES": ("B", "Europe"),
    "TCL": ("B", "Europe"),
    "Prime League": ("B", "Europe"),
    "Rift Legends": ("B", "Europe"),
    "Hitpoint Masters": ("B", "Europe"),
    "Hellenic Legends League": ("B", "Europe"),
    "Esports Balkan League": ("B", "Europe"),
    "Road of Legends": ("B", "Europe"),
    "Liga Portuguesa": ("B", "Europe"),
    "La Ligue Française": ("B", "Europe"),
    "NLC": ("B", "Europe"),
    "SuperLiga": ("B", "Europe"),
}


def champion_list(s: Stage) -> str:
    """Riot's list of champions. The night job has no files: it asks Riot, and only when a champion is new."""
    if not s.night:
        return RIOT.read_text()
    known = [
        {"key": k, "name": n, "id": p, "tags": []}
        for k, n, p in (
            x.split("|") for x in psql("select id, name, picture from champions").splitlines()
        )
    ]
    played = {
        n for (n,) in s.q("select champion from b.players union select champion from b.draft")
    }
    if not played - {None} <= {x["name"] for x in known}:
        ask = lambda path: urlopen(f"https://ddragon.leagueoflegends.com/{path}", timeout=60).read()
        newest = json.loads(ask("api/versions.json"))[0]
        return ask(f"cdn/{newest}/data/en_US/champion.json").decode()
    return json.dumps({"data": {x["key"]: x for x in known}})


def build(s: Stage) -> tuple[dict[str, list[dict]], dict[str, str]]:
    db, q = s.db, s.q
    # --- which games, and our own numbers ---
    db.execute(
        f"create temp table g as select *, regexp_replace(league, ' 20[0-9][0-9]( Season Finals)?$', '') lg, source = 'grid' starter from b.games where event not like 'GRID-TEST%' and started_at is not null and ({s.only})"
    )
    db.execute(
        "create or replace temp table g as select * replace (row_number() over (partition by series order by game_number) as game_number) from g"
    )  # a game played again keeps GRID's number, so 2, 3 is 1, 2
    s.team_names(
        q(
            "select team, replace(any_value(name), 'Eports', 'Esports'), min(day), max(day) from b.names join (select blue team, started_at as day from g union all select red, started_at from g) using (team) group by 1"
        )
    )
    s.same_players(
        "select game, player, name, team from b.players where game in (select game from g)"
    )
    s.number("team", "select team as key, grp from team_name")
    s.number("player", "select player as key, grp from same")
    leagues = s.leagues(LEAGUES, (None, None))
    ours = "(select blue from g where starter union select red from g where starter)"
    s.not_counted(
        leagues,
        ours,
        f"select unnest([blue, red]) from g where started_at >= '{SINCE}' and (blue in {ours} or red in {ours})",
    )
    s.number(
        "league",
        "select lg as key, lg as grp from g union select lg, lg from planned union select lg, lg from left_out",
    )
    s.number(
        "tournament",
        "select event as key, event as grp from g union select event, event from planned union select event, event from left_out",
    )
    s.number(
        "match",
        "select series as key, series as grp from g union select series, series from planned union select series, series from left_out",
    )
    s.number("game", "select game as key, game as grp from g")

    s.groups()

    # --- lists ---
    lists: dict[str, list[dict]] = {}
    lists["teams"] = s.team_rows(
        q("""select i.id, arg_min(t.name, t.team), bool_or(t.team in (select team from b.teams where source = 'grid'))
        from team_name t join team_id i on i.src = t.team group by 1 order by 1"""),
        s.data("teams")["teams"],
    )
    lists["players"] = s.player_rows(
        q(
            "select i.id, arg_max(p.name, p.started_at) from b.players p join player_id i on i.src = p.player join g using (game) group by 1"
        ),
        s.data("players")["players"],
    )
    lists["leagues"] = [
        dict(id=i, slug=slug(n), name=n, region=leagues[n][1], is_international=n in INTERNATIONAL)
        for i, n in q("select id, src from league_id order by 1")
    ]
    lists["tournaments"] = []
    for i, league, lg, event, year in q(
        "select t.id, l.id, g.lg, event, any_value(season) from (select lg, event, season from g union all select lg, event, coalesce(try_cast(regexp_extract(event, '20[0-9]{2}') as int), year(starts_at)) from (from planned union all from left_out)) g join tournament_id t on t.src = event join league_id l on l.src = lg group by all order by 1"
    ):
        name = re.sub(r"\s*\b20\d\d\b", "", event.split(" - ", 1)[-1]).strip() or lg
        lists["tournaments"].append(
            dict(
                id=i,
                league_id=league,
                slug=slug(event),
                name=name,
                year=year,
                tier=leagues[lg][0],
                tier_type="qualifier" if "Promotion" in name else "main",
            )
        )
    lists["patches"] = [
        dict(
            id=a * 100 + b, major=a, minor=b, game_version=p, name=f"{a + 10 if a > 14 else a}.{b}"
        )
        for (p,) in q("select distinct patch from g where patch is not null order by 1")
        for a, b in [map(int, p.split("."))]
    ]
    riot = {v["name"]: v for v in json.loads(champion_list(s))["data"].values()}
    lists["champions"] = [
        dict(
            id=int(v["key"]),
            slug=slug(n),
            name=n,
            picture=v["id"],
            classes="{" + ",".join(v["tags"]) + "}",
        )
        for n, v in riot.items()
    ]
    lists["items"] = [
        dict(id=i, name=n, kind=k)
        for i, n, k in q("""select item_id::int, arg_max(item, started_at), case when item_id::int in (2055, 3340, 3363, 3364) then 'ward' else coalesce(any_value(item_kind) filter (item_kind in ('finished', 'boots')), 'other') end
        from (select game, item_id, item, item_kind from b.items_held union all select game, item_id, item, item_kind from b.item_trades) join b.games using (game) where item_id is not null group by 1 order by 1""")
    ]
    s.table("item_kind", "id int, kind varchar", [(x["id"], x["kind"]) for x in lists["items"]])
    s.table("champion_id", "src varchar, id int", [(n, int(v["key"])) for n, v in riot.items()])

    s.final_players(
        "select game, player, champion as played from b.players where game in (select game from g)"
    )
    s.final_teams("select game, blue team from g union all select game, red from g")
    s.new_names(
        "increaseLevel|destroy(Tower|Fortifier|Nexus|TurretPlate(Top|Mid|Bot)[123]?)|slay(Baron|Dragon|ElderDragon|RiftHerald|VoidGrub|RiftScuttler(Top|Bot)|(Infernal|Mountain|Cloud|Ocean|Hextech|Chemtech)Drake|(Voracious|Ruinous|Thornbound)Atakhan)"
    )
    # what the kill list says; GRID wrote one moment of one game twice and counted it twice at the end
    db.execute("""create temp table fights as with k as (select game, t, victim, any_value(killer) killer, any_value(assists) assists, count(*) - 1 twice from b.kills group by 1, 2, 3),
        p as (select game, killer player, 1 k, 0 d, 0 a, 0 twice from k union all select game, victim, 0, 1, 0, twice from k union all select game, unnest(assists), 0, 0, 1, 0 from k)
        select game, player, sum(k)::int kills, sum(d)::int deaths, sum(a)::int assists, sum(twice)::int twice from p group by all""")

    # --- games and everything in them: one SELECT per table, columns by name ---
    G = "join g on g.game = x.game join game_id gi on gi.src = x.game"
    T, P = "join team_id ti on ti.src = x.team", "join player_id pi on pi.src = x.player"
    final = lambda name: f"(j->>'{name}')::double"
    multi = lambda n: (
        f"case when j is not null then coalesce((j->'multikills'->>'{n}')::int, 0) end"
    )
    takes = lambda kind, where="true": (
        f"case when g.starter then (select count(*) from b.objective_takes o where o.game = x.game and o.team = x.team and o.kind = '{kind}' and {where}) end"
    )
    # from the final state; a game without one is counted from its timeline
    goal = lambda kind, *names: (
        "case when j is not null then "
        + " + ".join(f"coalesce((j->'objectives'->>'{x}')::int, 0)" for x in names)
        + f" else {takes(kind)} end"
    )
    # 0 to 1 on the map picture, from the top left, own base at the bottom left
    place = lambda x, y, to: (
        f"(x.{x} * {SX} + {AX})::real as {to}x, (1 - (x.{y} * {SY} + {AY}))::real as {to}y"
    )
    nth = lambda order: f"row_number() over (partition by x.game, x.player order by {order})"
    tables = {
        "matches": s.all_matches(
            """select distinct on (m.id) m.id as id, t.id as tournament_id, x.stage as stage, mg.group_name, replace(f.best_of, 'best-of-', '')::int as best_of,
              min(x.started_at) over (partition by x.series) as started_at, least(b.id, r.id) as team_1_id, greatest(b.id, r.id) as team_2_id
            from g x join match_id m on m.src = x.series join tournament_id t on t.src = x.event join team_id b on b.src = x.blue join team_id r on r.src = x.red
            left join f.files f on f.sid = x.series left join match_group mg on mg.src = x.series order by m.id, x.game_number""",
            "select x.series, t.team from b.teams t join g x on x.game = t.game where t.win",
        ),
        "games": """select gi.id as id, m.id as match_id, x.game_number, split_part(x.patch, '.', 1)::int * 100 + split_part(x.patch, '.', 2)::int as patch_id, x.started_at,
              round(x.minutes * 60)::int as duration_seconds, case when x.starter then 'hackathon' else 'open access' end as source
            from g x join game_id gi on gi.src = x.game join match_id m on m.src = x.series""",
        "team_games": f"""select gi.id as game_id, ti.id as team_id, o.id as opponent_id, x.side, x.win as is_winner,
              {goal("dragon", "slayInfernalDrake", "slayMountainDrake", "slayCloudDrake", "slayOceanDrake", "slayHextechDrake", "slayChemtechDrake", "slayElderDragon")} as dragons,
              {goal("baron", "slayBaron")} as barons, {goal("grubs", "slayVoidGrub")} as grubs, {goal("herald", "slayRiftHerald")} as heralds, case when g.starter then (select count(*) from b.inhibitors o where o.game = x.game and o.team = x.team) when j is not null then coalesce((j->'objectives'->>'destroyFortifier')::int, 0) end as inhibitors,
              case when g.starter then {takes("tower")} + (select count(*) from e.nexus n where n.game = x.game and n.side <> x.side) else {goal("tower", "destroyTower")} end as towers, {goal("atakhan", "slayVoraciousAtakhan", "slayRuinousAtakhan", "slayThornboundAtakhan")} as atakhans,
              coalesce({final("kills")}::int, fk.kills, 0) as kills,
              case when g.starter and ((j->'baronPowerPlays') is not null or (j->'forwardPercentage') is not null) then coalesce(list_sum((j->'baronPowerPlays')::int[]), 0)::int end as baron_buff_gold
            from b.teams x {G} {T} join team_id o on o.src = case when g.blue = x.team then g.red else g.blue end
            left join (select game, team, numbers::json j from final_team) z on z.game = x.game and z.team = x.team
            left join (select f.game, p.team, sum(f.kills)::int kills from fights f join b.players p using (game, player) join g on g.game = f.game and g.starter group by all) fk on fk.game = x.game and fk.team = x.team""",
        "team_tactics": f"""select gi.id as game_id, ti.id as team_id, case x.jungle_top_start when true then 'top' when false then 'bot' end as jungle_start, x.invade as has_invaded, x.setup as early_lane_setup,
              x.late_snapshots as late_checks, x.late_grouped as late_grouped_checks from b.teams x {G} {T} where g.starter""",
        # two games of 2025-05-12 name Malrang a second jungler; Rell and Karma were the support picks
        "player_games": f"""select gi.id as game_id, pi.id as player_id, ti.id as team_id,
              case when x.name = 'Malrang' and x.champion in ('Rell', 'Karma') and year(x.started_at) = 2025 then 'support' else x.role end as role, c.id as champion_id,
              case when g.starter then coalesce(e.kills, 0) else {final("kills")}::int end as kills,
              coalesce({final("deaths")}::int - coalesce(e.twice, 0), e.deaths, case when g.starter then 0 end) as deaths, case when g.starter then coalesce(e.assists, 0) else {final("killAssistsGiven")}::int end as assists, {final("totalMoneyEarned")}::int as gold_earned,
              case when j is not null then coalesce((j->'unitKills'->>'minion')::int, 0) end as lane_cs, case when j is not null then coalesce((j->'unitKills'->>'neutralMinion')::int, 0) end as jungle_cs,
              {final("damageDealt")}::int as damage_dealt, {final("damageTaken")}::int as damage_taken, x.vision_score, x.wards_cleared as wards_destroyed,
              {multi(2)} as double_kills, {multi(3)} as triple_kills, {multi(4)} as quadra_kills, {multi(5)} as penta_kills,
              ({final("forwardPercentage")} / 100)::real as enemy_half_share, case when g.starter then coalesce(ru.runes, '{{}}') end as item_runes
            from b.players x {G} {T} {P} join champion_id c on c.src = x.champion
            left join final_player z on z.game = x.game and z.id = pi.id left join fights e on e.game = x.game and e.player = x.player
            left join (select game, player, '{{' || string_agg('"' || rune || '"', ',' order by rune) || '}}' runes from (select distinct game, player, rune from b.items_held where rune is not null) group by all) ru on ru.game = x.game and ru.player = x.player""",
        # who helped whom: starter games from the kill list, as above, the others from the final state
        "assist_pairs": """select gi.id as game_id, k.id as killer_id, h.id as assister_id, sum(x.n)::int as kills from (
              select game, killer, helper, count(*) n from (select game, killer, unnest(assists) helper from (select game, t, victim, any_value(killer) killer, any_value(assists) assists from b.kills group by 1, 2, 3)) semi join (select game from g where starter) using (game) group by all
              union all select z.game, a.player, c.player, z.assists from f.helped z join who a on a.game = z.game and a.src = z.player join who c on c.game = z.game and c.src = z.helper semi join (select game from g where not starter) o on o.game = z.game) x
            join game_id gi on gi.src = x.game join player_id k on k.src = x.killer join player_id h on h.src = x.helper group by all""",
        "draft_steps": f"select gi.id as game_id, x.seq as step_number, x.kind, ti.id as team_id, c.id as champion_id from b.draft x {G} {T} left join champion_id c on c.src = x.champion",
        # running totals: everything before the full minute
        "team_minutes": f"""with taken as (select game, team, t, kind from b.objective_takes union all select game, team, t, 'inhibitor' from b.inhibitors
                union all select n.game, if(n.side = 'blue', g.red, g.blue), n.t, 'tower' from e.nexus n join g using (game) union all select distinct game, killer_team, t, 'kill ' || victim from b.kills),
              m as (select x.game, x.team, x.gold_lead lead, unnest(range(1, len(x.gold_lead) + 1)) as minute from b.teams x join g using (game) where g.starter)
            select gi.id as game_id, ti.id as team_id, x.minute, round(any_value(x.lead[x.minute]))::int as gold_lead, count(*) filter (starts_with(t.kind, 'kill')) as kills,
              {", ".join(f"count(*) filter (t.kind = '{kind}') as {name}" for kind, name in SO_FAR.items())}
            from m x {G} {T} left join taken t on t.game = x.game and t.team = x.team and t.t < x.minute * 60 where x.lead[x.minute] is not null group by all""",
        # joined to the players of the game: substitutes on the bench are listed with 0 gold
        "player_minutes": f"""with m as (select x.game, x.player, x.minute, x.net_worth, x.xp, x.cs, p.team, case when p.name = 'Malrang' and p.champion in ('Rell', 'Karma') and year(p.started_at) = 2025 then 'support' else p.role end as role
                from b.player_checkpoints x join b.players p using (game, player)),
              k as (select game, t, victim, any_value(killer) killer, any_value(assists) assists from b.kills group by 1, 2, 3),
              did as (select game, killer player, t, 'kill' kind from k union all select game, victim, t, 'death' from k union all select game, player, t::int, 'death' from (select l.game, l.t, coalesce(w.player, l.player) player from e.life l left join who w on w.game = l.game and w.src = l.player)
                union all select game, unnest(assists), t, 'assist' from k union all select distinct game, player, min(t), 'level' from b.level_ups group by game, player, level),
              so_far as (select m.game, m.player, m.minute, count(*) filter (d.kind = 'kill') kills, count(*) filter (d.kind = 'death') deaths, count(*) filter (d.kind = 'assist') assists, 1 + count(*) filter (d.kind = 'level') as level
                from m left join did d on d.game = m.game and d.player = m.player and d.t < m.minute * 60 group by all)
            select gi.id as game_id, pi.id as player_id, x.minute, round(x.net_worth)::int as gold, round(x.xp)::int as xp, x.cs, s.level, s.kills, s.deaths, s.assists,
              (round(x.net_worth) - round(y.net_worth))::int as gold_lead, (round(x.xp) - round(y.xp))::int as xp_lead, x.cs - y.cs as cs_lead
            from m x join so_far s using (game, player, minute) left join m y on y.game = x.game and y.minute = x.minute and y.role = x.role and y.team <> x.team {G} {P}""",
        # two towers in the same second: GRID's own "first tower" says which one is the first
        "events.objectives": """with o as (
            select gi.id as game_id, ti.id as team_id, pi.id as player_id, x.kind, x.t as happened_at, case when x.kind = 'dragon' then x.variant end as dragon_type,
              case when x.kind = 'plate' then rtrim(x.lane, '123') when x.kind = 'scuttle' then x.variant else x.lane end as lane,
              case when x.kind = 'tower' then x.variant when x.kind = 'plate' then nullif(ltrim(x.lane, 'abdimopt'), '') end::int as tower_tier, null::int as respawned_at, x.kind = 'tower' and f.first_tower as is_first
              from b.objective_takes x {G} {T} left join player_id pi on pi.src = x.player left join b.teams f on f.game = x.game and f.team = x.team
            union all select gi.id, ti.id, pi.id, 'inhibitor', x.t, null, x.lane, null, x.back_t, false from b.inhibitors x {G} {T} left join player_id pi on pi.src = x.player
            union all select gi.id, ti.id, pi.id, 'tower', x.t::int, null, null, 4, null, false from e.nexus x {G} join team_id ti on ti.src = case x.side when 'blue' then g.red else g.blue end left join player_id pi on pi.src = x.player)
            select game_id, event_number, row_number() over (partition by game_id, kind order by event_number)::int as number_of_kind, * exclude (game_id, is_first, event_number)
              from (select *, row_number() over (partition by game_id order by {ORDER})::int as event_number from o)
            """.replace("{G}", G)
        .replace("{T}", T)
        .replace(
            "{ORDER}", "happened_at, kind, is_first desc, team_id, lane, tower_tier, player_id"
        ),
        "events.kills": f"""select game_id, (row_number() over (partition by game_id order by happened_at, is_first desc, victim_id))::int as event_number, * exclude (game_id, is_first) from (
            select * from (select distinct on (gi.id, x.t, v.id) gi.id as game_id, x.t as happened_at, coalesce(f.first_blood, false) as is_first, k.id as killer_id, v.id as victim_id, kt.id as killer_team_id, vt.id as victim_team_id,
              '{{' || coalesce((select string_agg(h.id::varchar, ',' order by h.id) from player_id h where list_contains(x.assists, h.src)), '') || '}}' as assister_ids,
              {place("killer_x", "killer_y", "killer_")}, {place("victim_x", "victim_y", "victim_")}, d.respawn as respawn_seconds
            from b.kills x {G} left join (select game, t, victim, any_value(respawn) respawn from (select k.* exclude (victim), coalesce(w.player, k.victim) as victim from e.kills k left join who w on w.game = k.game and w.src = k.victim) group by all) d on d.game = x.game and d.t = x.t and d.victim = x.victim left join b.teams f on f.game = x.game and f.team = x.killer_team join player_id k on k.src = x.killer join player_id v on v.src = x.victim join team_id kt on kt.src = x.killer_team join team_id vt on vt.src = x.victim_team order by gi.id, x.t, v.id, k.id)
            union all select gi.id, x.t::int, false, null, pi.id, null, ti.id, '{{}}', null, null, null, null, null from (select l.* exclude (player), coalesce(w.player, l.player) player from e.life l left join who w on w.game = l.game and w.src = l.player) x {G} {P}
              join b.players b on b.game = x.game and b.player = x.player join team_id ti on ti.src = b.team)""",
        # the last of the same item a player bought is the one that can still be there at the end
        "events.items": f"""with n as (select x.*, {nth("x.t, x.kind, x.item_id")} as number from b.item_trades x),
              x as (select n.*, n.kind = 'bought' and k.kind in ('finished', 'boots') and row_number() over (partition by n.game, n.player, n.item_id, n.kind order by n.number) = 1 as is_new
              from n left join item_kind k on k.id = n.item_id::int)
            select gi.id as game_id, pi.id as player_id, x.number as event_number, x.t as happened_at, x.kind, x.item_id::int as item_id,
              case when x.kind = 'bought' then coalesce(h.at_end, false) and row_number() over (partition by x.game, x.player, x.item_id, x.kind order by x.number desc) = 1 end as is_kept,
              case when is_new then row_number() over (partition by x.game, x.player, is_new order by x.number) end as build_order
            from x {G} {P} left join (select game, player, item_id, bool_or(at_end) at_end from b.items_held group by all) h on h.game = x.game and h.player = x.player and h.item_id = x.item_id""",
        "events.level_ups": f"select gi.id as game_id, pi.id as player_id, x.level, min(x.t) as happened_at from b.level_ups x {G} {P} group by all",
        "events.ultimates": f"select gi.id as game_id, pi.id as player_id, {nth('x.t')} as event_number, x.t as happened_at from b.ultimates x {G} {P}",
        "events.control_wards": f"""select gi.id as game_id, pi.id as player_id, {nth("x.t, x.kind, x.spot_x, x.spot_y")} as event_number, ti.id as team_id, x.t as happened_at, x.kind,
              {place("spot_x", "spot_y", "")} from b.control_wards x {G} {T} {P}""",
        # every status GRID sends is the Baron buff: in 2025 it had the wrong name "Bloody Petals" or none, but always came with a Baron
        "events.buffs": f"""select gi.id as game_id, pi.id as player_id, 'baron' as kind, x.t::int as happened_at, max(case when x.until - x.t <= 200 then x.until end)::int as ended_at
            from (select coalesce(w.player, b.player) player, b.* exclude (player) from e.buffs b left join who w on w.game = b.game and w.src = b.player) x {G} {P} group by all""",
        "events.movement": f"""select gi.id as game_id, pi.id as player_id, x.part as minute, ti.id as team_id,
              {places(f"list_transform(x.xs::double[], lambda v: v * {SX} + {AX})")} as xs, {places(f"list_transform(x.ys::double[], lambda v: 1 - (v * {SY} + {AY}))")} as ys
            from (select m.* exclude (player), coalesce(w.player, m.player) player from e.movement m left join who w on w.game = m.game and w.src = m.player) x {G} {P} join b.players b on b.game = x.game and b.player = x.player join team_id ti on ti.src = b.team""",
        "raw.team_games": f"select gi.id as game_id, ti.id as team_id, x.numbers as stats from final_team x {G} {T}",
        "raw.player_games": f"select gi.id as game_id, pi.id as player_id, z.j::varchar as stats from b.players x {G} {P} join final_player z on z.game = x.game and z.id = pi.id",
    }
    return lists, tables
