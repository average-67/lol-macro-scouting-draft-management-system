import { useState } from 'react'
import { type EarlyJungle, type LaneKills, MapKind, MapPhase, useMaps } from '@/api/generated'
import { MapLegend, MapPanel } from '@/components/map/map-explorer'
import { PlaceList } from '@/components/map/place-list'
import { KindIcon } from '@/components/map/vision/kind-icon'
import { aGame, useCells } from '@/components/map/vision/vision-cells'
import { Status } from '@/components/page-head/page-head'
import { BarList } from '@/components/shared/charts/bars'
import { Block, Note } from '@/components/shared/layout/block'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { withLeague } from '@/components/shared/pictures/league'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { riftPlaces, spacedOut } from '@/lib/map/places'
import { ok } from '@/lib/query/api'
import { live } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'

const NOUN = 'early kills'
const SPOTS = 4
const GAP = 0.14
const NAME = { top: 'Top lane', mid: 'Mid lane', bot: 'Bot lane', jungle: 'River and jungle' }

type Part = keyof typeof NAME

const partOf = ({ u, v }: { u: number; v: number }): Part => {
  if ((u < 0.2 && v < 0.65) || (v < 0.2 && u < 0.65)) return 'top'
  if ((v > 0.8 && u > 0.35) || (u > 0.8 && v > 0.35)) return 'bot'
  return Math.abs(u + v - 1) < 0.11 ? 'mid' : 'jungle'
}

export function JunglerKills({ early }: { early: EarlyJungle }) {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const q = useMaps(team, MapKind.jungler_kills, { window, phase: MapPhase.laning })
  const m = ok(q.data)
  const kills = early.jungler_kills.filter((k) => live(k.kills.team))
  return (
    <Block
      mark="sword"
      title="Early kills with the jungler"
      sub={`Kills before 14:00 the jungler made or helped with, over ${unitCount(early.games)}, drawn from their base on either side. Press a part of the map to see only its kills. A spot takes the name of the nearest camp, pit or turret. A record: it did not reliably predict later games.`}
    >
      {kills.length === 0 ? (
        <Note>No early kill with the jungler in this window.</Note>
      ) : m ? (
        <KillMap m={m} kills={kills} />
      ) : (
        <Status pending={q.isPending} res={q.data} />
      )}
    </Block>
  )
}

type KillMapProps = { m: Parameters<typeof useCells>[0]; kills: LaneKills[] }

function KillMap({ m, kills }: KillMapProps) {
  const [over, setOver] = useState<string>()
  const [chosen, setChosen] = useState<string>()
  const part = over ?? chosen
  const [hover, setHover] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const { mine, league, max } = useCells(m, 'all')
  const { grid } = m.team
  const icon = <KindIcon kind={MapKind.jungler_kills} />
  const spots = spacedOut(riftPlaces(mine, league), GAP).slice(0, SPOTS)
  const topOf = (name?: string) => spots.find((p) => p.name === name)?.top.id ?? null
  const pin = (id: number | null) => setPinned(id === pinned ? null : id)
  const at = mine.find((c) => c.id === (hover ?? pinned))
  const nameOf = (c: { u: number; v: number }) => NAME[partOf(c)]
  const active = at && riftPlaces([at])[0]?.name
  const out = (c: { u: number; v: number }) => !!part && nameOf(c) !== part
  return (
    <>
      <p className="mb-2">
        Where their jungler makes or helps with kills before 14:00.{' '}
        <span className="text-muted-foreground">
          {withLeague(
            `${aGame(mine, m.team_games)} a game, league ${aGame(league, m.league_games)}`,
          )}
        </span>
      </p>
      <div className="grid items-start gap-x-6 gap-y-4 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <MapLegend mode="density" max={max} noun={NOUN} />
          <MapPanel
            image={MAP_IMAGE}
            alt="Map of the early kills with their jungler"
            grid={grid}
            noun={NOUN}
            cells={mine}
            other={new Map(league.map((c) => [c.id, c]))}
            games={m.team_games}
            mode="density"
            max={max}
            places={spacedOut(
              riftPlaces(mine, league, (c) => !out(c)),
              GAP,
            ).slice(0, SPOTS)}
            icon={icon}
            active={active}
            dim={out}
            hover={hover}
            pinned={pinned}
            onHover={setHover}
            onPin={pin}
          />
        </div>
        <div className="grid min-w-0 gap-4">
          <BarList
            stacked
            label="Parts of the map"
            unit={NOUN}
            hl={at ? nameOf(at) : part}
            pinned={chosen ?? ''}
            onHover={setOver}
            onPick={(name) => setChosen(name === chosen ? undefined : name)}
            items={kills
              .toSorted((a, b) => b.kills.team.count - a.kills.team.count)
              .map(({ lane, kills: { team, league: theirs } }) => {
                const name = NAME[lane ?? 'jungle']
                return { key: name, name, label: name, share: team, ref: theirs }
              })}
          />
          <PlaceList
            places={spots}
            noun={NOUN}
            games={m.team_games}
            icon={icon}
            active={active}
            pinned={riftPlaces(mine.filter((c) => c.id === pinned))[0]?.name ?? ''}
            onHover={(name) => setHover(topOf(name))}
            onPick={(name) => pin(topOf(name))}
          />
        </div>
      </div>
    </>
  )
}
