import {
  type EarlyJungle,
  type Lane,
  MapKind,
  type MapOut,
  MapPhase,
  useMaps,
} from '@/api/generated'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { cellsOf, heatRadius, heatWeight } from '@/components/map/map-explorer'
import { PlaceMarks } from '@/components/map/place-marks'
import { at } from '@/components/map/replay'
import { PLATE, RiftMap } from '@/components/map/rift-marks'
import { GoLink } from '@/components/shared/layout/go'
import { KindIcon } from '@/components/map/vision/kind-icon'
import { withLeague } from '@/components/shared/pictures/league'
import { Block, Note } from '@/components/shared/layout/block'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { useLinks } from '@/hooks/address/use-links'
import { riftPlaces, spacedOut } from '@/lib/map/places'
import { ok } from '@/lib/query/api'
import {
  isSmall,
  live,
  pct,
  percent,
  percentText,
  type Share,
  wholePercent,
} from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

const SPOT: Record<Lane, { u: number; v: number }> = {
  top: { u: 0.2, v: 0.19 },
  mid: { u: 0.5, v: 0.5 },
  bot: { u: 0.8, v: 0.82 },
}
const LEAST = 0.5
const MARKED = 4
const GAP = 0.18
const KILLS = 'early kills'
const SELDOM = 5

const seldom = (s: { team: Share; league: Share }) =>
  live(s.team) && percent(s.team) <= SELDOM && percent(s.league) <= SELDOM

type EarlyProps = { early: EarlyJungle }

export function LaneKillsBlock({ early }: EarlyProps) {
  const any = early.jungler_kills.some((k) => live(k.kills.team))
  return (
    <Block
      mark="sword"
      title="Lane the jungler helps"
      lead="The larger the mark, the more of the jungler's early kills are there."
      sub={`Kills before 14:00 the jungler made or helped with, in a lane, over ${unitCount(early.games)}. A record: it did not reliably predict later games.`}
    >
      {any ? (
        <RiftMap className="mx-auto max-w-[26rem]">
          <ul aria-label="Early kills of the jungler by lane">
            {early.jungler_kills.map(({ lane, kills: { team, league } }) => (
              <li
                key={lane}
                tabIndex={0}
                {...tipOn(shareCard(`${capitalise(lane)} lane`, team, { unit: KILLS, league }))}
                className="absolute grid -translate-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-ring"
                style={at(SPOT[lane])}
              >
                <span
                  aria-hidden
                  className={cn(
                    'col-start-1 row-start-1 rounded-full bg-chart-1/45 ring-1 ring-chart-1',
                    isSmall(team) && 'opacity-few',
                  )}
                  style={{ width: `${4 + pct(team) / 12}rem`, height: `${4 + pct(team) / 12}rem` }}
                />
                <span className="col-start-1 row-start-1 grid justify-items-center gap-0.5">
                  <span className={cn(PLATE, 'text-label font-bold text-foreground tabular-nums')}>
                    <span className="sr-only">{capitalise(lane)} lane: </span>
                    {percentText(team)}
                  </span>
                  {live(league) && (
                    <span className={cn(PLATE, 'text-muted-foreground')}>
                      {withLeague(`league ${wholePercent(pct(league))}`)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </RiftMap>
      ) : (
        <Note>No early kill with the jungler in this window.</Note>
      )}
    </Block>
  )
}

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
