import { type EarlyJungle, MapKind, type MapOut, MapPhase, useMaps } from '@/api/generated'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { cellsOf, heatRadius, heatWeight } from '@/components/map/map-explorer'
import { PlaceMarks } from '@/components/map/place-marks'
import { RiftMap } from '@/components/map/rift-marks'
import { GoLink } from '@/components/shared/layout/go'
import { KindIcon } from '@/components/map/vision/kind-icon'
import { Block } from '@/components/shared/layout/block'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { useLinks } from '@/hooks/address/use-links'
import { riftPlaces, spacedOut } from '@/lib/map/places'
import { ok } from '@/lib/query/api'
import { live, percent, type Share } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'

const LEAST = 0.5
const MARKED = 4
const GAP = 0.18
const SELDOM = 5

const seldom = (s: { team: Share; league: Share }) =>
  live(s.team) && percent(s.team) <= SELDOM && percent(s.league) <= SELDOM

type EarlyProps = { early: EarlyJungle }

type HeatRiftProps = { m?: MapOut; kind: MapKind; what: string }

const HeatRift = ({ m, kind, what }: HeatRiftProps) => {
  const cells = m ? cellsOf(m.team, m.team_games, 'all') : []
  const max = Math.max(0.001, ...cells.map((c) => c.perGame))
  return (
    <RiftMap skip={(l) => l.kind !== 'nexus'} className="mx-auto max-w-[26rem]">
      <HeatLayer
        points={cells
          .filter((c) => c.perGame / max > LEAST / 10)
          .map((c) => ({ u: c.u, v: c.v, w: heatWeight(c.perGame, max) }))}
        max={1}
        radius={heatRadius(m?.team.grid ?? 10)}
      />
      <PlaceMarks
        places={spacedOut(riftPlaces(cells), GAP).slice(0, MARKED)}
        icon={<KindIcon kind={kind} />}
      />
      <span className="sr-only">
        Heat map of {what}
        {m ? ` over ${unitCount(m.team_games)}` : ''}
      </span>
    </RiftMap>
  )
}

export function WardPlaces() {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const m = ok(useMaps(team, MapKind.wards, { window }).data)
  const links = useLinks()
  if (!m || m.no_data || m.team.rows.length === 0) return null
  return (
    <Block
      mark="ward"
      title="Control ward spots"
      lead="Brighter: more control wards there."
      sub={`Over ${unitCount(m.team_games)}, drawn from their base on either side.`}
      aside={<GoLink go={links.map(MapKind.wards)}>By phase</GoLink>}
    >
      <HeatRift m={m} kind={MapKind.wards} what="their control wards" />
    </Block>
  )
}

export function JunglerPlaces() {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const phase = MapPhase.laning
  const m = ok(useMaps(team, MapKind.jungler, { window, phase }).data)
  const links = useLinks()
  return (
    <Block
      mark="jungle"
      title="Early jungle spots"
      lead="Brighter: they are there more often before 14:00."
      sub="One place every 15 seconds, outside the base, drawn from their base on either side."
      aside={<GoLink go={links.jungle()}>All phases</GoLink>}
    >
      <HeatRift m={m} kind={MapKind.jungler} what="where the jungler stands" />
    </Block>
  )
}

export const playsOf = (early: EarlyJungle) =>
  (
    [
      { mark: 'sword', label: 'Invades', of: early.invaded },
      { mark: 'top', label: 'Lane swaps', of: early.lane_swapped },
    ] as const
  ).filter((p) => !seldom(p.of))

export function EarlyStats({ early }: EarlyProps) {
  const plays = playsOf(early)
  return (
    <Block
      mark="camp"
      title="More before 14:00"
      sub="Invade: a player in the enemy jungle before the camps come. Lane swap: two or more players top from 1:40 to 3:00. What is rare for them and for the league is left out. History, not a forecast."
    >
      <Stats label="Early game">
        {plays.map(({ mark, label, of }) => (
          <Stat key={label} mark={mark} label={label} share={of.team} league={of.league} />
        ))}
      </Stats>
    </Block>
  )
}
