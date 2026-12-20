import { useMemo } from 'react'
import {
  useChampions,
  useDraftHabits,
  useEconomy,
  useMaps,
  useMatchup,
  useObjectives,
  usePlayers,
} from '@/api/generated'
import { HeatLayer } from '@/components/map/heat-layer'
import { allSpots, cellsOf, heatRadius, heatWeight } from '@/components/map/map-explorer'
import { useRouteTeam } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { ChampionIcon, MAP_IMAGE } from '../shared/champion-icon'
import { Share } from '../shared/count'
import { FeatureTile, Peek } from './feature-tile'
import { useStartSearch } from './start-blocks'

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="text-label text-muted-foreground">{children}</p>
)

const useStart = () => ({ ...useStartSearch(), team: useRouteTeam() ?? '' })

export function DraftTile() {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const total = ok(champs.data)?.length
  return (
    <FeatureTile
      to="/teams/$team/draft"
      name="Draft board"
      line="Plan a Fearless series: what is locked, what to ban next."
      lead
      empty={!champs.isPending && total === undefined}
    >
      <Peek pending={champs.isPending} data={total}>
        {(n) => (
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-kpi leading-none font-semibold">{n} open</span>
            <span className="xn">
              champions in game 1; each Fearless game locks the ones picked
            </span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function CounterTile() {
  const { team, window } = useStart()
  const q = useDraftHabits(team, { window })
  const pick = ok(q.data)?.first_picks.find((c) => c.rate.total > 0)
  return (
    <FeatureTile
      to="/teams/$team/draft"
      name="Counter-plan"
      line="For each of their picks, the strongest lane answer still open to us."
      lead
      empty={!q.isPending && !pick}
    >
      <Peek pending={q.isPending} data={pick}>
        {(c) => (
          <div className="flex items-center gap-2">
            <ChampionIcon name={c.champion} size={28} />
            <span className="min-w-0 flex-1">Likeliest first pick: {c.champion}</span>
            <Share value={c.rate} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function BriefTile() {
  const { team, window } = useStart()
  const q = useDraftHabits(team, { window })
  const ban = ok(q.data)?.first_bans.find((c) => c.rate.total > 0)
  return (
    <FeatureTile
      to="/teams/$team/report"
      name="Match report"
      line="One to three printable pages for the desk, light or dark."
      lead
      empty={!q.isPending && !ban}
    >
      <Peek pending={q.isPending} data={ban}>
        {(c) => (
          <div className="flex items-center gap-2">
            <ChampionIcon name={c.champion} size={28} banned />
            <span className="min-w-0 flex-1">First ban: {c.champion}</span>
            <Share value={c.rate} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function PlayersTile() {
  const { team, window } = useStart()
  const q = usePlayers(team, { window })
  const p = ok(q.data)
  return (
    <FeatureTile
      to="/teams/$team/players"
      name="Players"
      line="Who is on stage and what each plays."
      empty={!q.isPending && !p}
    >
      <Peek pending={q.isPending} data={p}>
        {(p) => (
          <>
            <div className="text-kpi leading-none font-semibold">
              {p.kept !== null ? `${p.kept} of 5 players stayed` : `${p.players.length} players`}
            </div>
            <Note>
              {p.stale
                ? `Check the lineup: they have not played since ${p.event}.`
                : `Lineup from ${p.event}.`}
            </Note>
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function ObjectivesTile() {
  const { team, window } = useStart()
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  return (
    <FeatureTile
      to="/teams/$team/objectives"
      name="Objectives"
      line="Who takes the first turret, dragon, herald and grubs."
      empty={!q.isPending && !o}
    >
      <Peek pending={q.isPending} data={o}>
        {(o) => (
          <>
            <div className="text-label text-muted-foreground">First turret taken</div>
            <Share value={o.first_turret.took} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function JungleTile() {
  const { team, window } = useStart()
  const q = useObjectives(team, { window })
  const j = ok(q.data)?.jungle ?? undefined
  return (
    <FeatureTile
      to="/teams/$team/jungle"
      name="Jungle"
      line="Which half of the map their jungler starts on."
      empty={!q.isPending && !j}
    >
      <Peek pending={q.isPending} data={j}>
        {(j) => (
          <>
            <div className="text-label text-muted-foreground">
              Top-half starts, season {j.split.match(/\d{4}$/)?.[0]}
            </div>
            <Share value={j.team} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function EconomyTile() {
  const { team, window } = useStart()
  const q = useEconomy(team, { window })
  const e = ok(q.data)?.gd15 ?? undefined
  return (
    <FeatureTile
      to="/teams/$team/economy"
      name="Economy"
      line="Gold lead at 15:00 and whether they close it out."
      empty={!q.isPending && !e}
    >
      <Peek pending={q.isPending} data={e}>
        {(e) => {
          const g = Math.round(e.shrunk)
          return (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-kpi leading-none font-semibold">
                {g > 0 ? '+' : g < 0 ? '−' : ''}
                {Math.abs(g)}
              </span>
              <span className="xn">
                gold at 15:00, {e.games.count}/{e.games.total} games
              </span>
            </div>
          )
        }}
      </Peek>
    </FeatureTile>
  )
}

export function MapTile() {
  const { team, window } = useStart()
  const q = useMaps(team, 'wards', { window })
  const m = ok(q.data)
  const cells = useMemo(() => (m ? cellsOf(m.team, m.games, 'all') : []), [m])
  const heat = useMemo(() => {
    const max = Math.max(0.001, ...cells.map((c) => c.perGame))
    return cells.map((c) => ({ u: c.u, v: c.v, w: heatWeight(c.perGame, max) }))
  }, [cells])
  return (
    <FeatureTile
      to="/teams/$team/maps"
      name="Vision and fights"
      line="Where their control wards, kills and deaths happen."
      empty={!q.isPending && !m}
    >
      <Peek pending={q.isPending} data={m}>
        {(d) => (
          <div className="flex items-center gap-3">
            <div className="relative aspect-square w-20 shrink-0 overflow-hidden rounded-md border border-border bg-card">
              <img
                src={MAP_IMAGE}
                alt="Summoner's Rift map"
                className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
                draggable={false}
              />
              <HeatLayer points={heat} max={1} radius={heatRadius(d.team.grid)} />
            </div>
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-kpi leading-none font-semibold">{allSpots(d)}</span>
              <span className="xn">control wards in {d.games} games</span>
            </span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

export function MatchupTile() {
  const { team, window, vs } = useStart()
  const q = useMatchup(team, { opponent: vs ?? '', window }, { query: { enabled: !!vs } })
  const m = ok(q.data)
  const habits = useDraftHabits(team, { window: m?.window }, { query: { enabled: !!m } })
  const aimed = ok(habits.data)
    ?.champions.filter((c) => c.banned_against.count > 0)
    .sort((a, b) => b.banned_against.count - a.banned_against.count)[0]
  return (
    <FeatureTile
      to="/teams/$team/matchup"
      name="Head to head"
      line="Their team and yours side by side: bans aimed at each other, past meetings."
    >
      {!vs ? (
        <Note>Pick your team to see the two side by side.</Note>
      ) : (
        <Peek pending={q.isPending || (!!m && habits.isPending)} data={aimed}>
          {(a) => (
            <div className="flex items-center gap-2">
              <ChampionIcon name={a.champion} size={28} banned />
              <span>Ban aimed at them: {a.champion}</span>
              <Share value={a.banned_against} compact />
            </div>
          )}
        </Peek>
      )}
    </FeatureTile>
  )
}
