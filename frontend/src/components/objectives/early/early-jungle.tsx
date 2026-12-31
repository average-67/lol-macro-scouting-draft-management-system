import { type EarlyJungle, type Lane, MapKind, MapPhase, useMaps } from '@/api/generated'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { cellsOf, heatRadius, heatWeight } from '@/components/map/map-explorer'
import { at } from '@/components/map/replay'
import { PLATE, RiftMap } from '@/components/map/rift-marks'
import { GoLink } from '@/components/shared/layout/go'
import { withLeague } from '@/components/shared/pictures/league'
import { Block, Note } from '@/components/shared/layout/block'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { useLinks } from '@/hooks/address/use-links'
import { ok } from '@/lib/query/api'
import {
  isSmall,
  live,
  pct,
  percent,
  percentText,
  type Share,
  shareText,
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
      title="Which lane does the jungler help?"
      lead="The larger the mark, the more of the jungler's early kills are there."
      sub={`Kills before 14:00 the jungler made or helped with, in a lane, over ${unitCount(early.games)}. A record: it did not reliably predict later games.`}
    >
      {any ? (
        <RiftMap skip={(m) => m.kind !== 'nexus'} className="mx-auto max-w-[26rem]">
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

export function JunglerPlaces() {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const phase = MapPhase.laning
  const m = ok(useMaps(team, MapKind.jungler, { window, phase }).data)
  const cells = m ? cellsOf(m.team, m.team_games, 'all') : []
  const max = Math.max(0.001, ...cells.map((c) => c.perGame))
  const links = useLinks()
  return (
    <Block
      mark="jungle"
      title="Where is the jungler early?"
      lead="Brighter: they are there more often before 14:00."
      sub="One place every 15 seconds, outside the base, drawn from their base on either side."
      aside={<GoLink go={links.map(MapKind.jungler)}>All phases</GoLink>}
    >
      <RiftMap skip={(l) => l.kind !== 'nexus'} className="mx-auto max-w-[26rem]">
        <HeatLayer
          points={cells
            .filter((c) => c.perGame / max > LEAST / 10)
            .map((c) => ({ u: c.u, v: c.v, w: heatWeight(c.perGame, max) }))}
          max={1}
          radius={heatRadius(m?.team.grid ?? 10)}
        />
        <span className="sr-only">
          Heat map of where the jungler stands{m ? ` over ${unitCount(m.team_games)}` : ''}
        </span>
      </RiftMap>
    </Block>
  )
}

export function EarlyStats({ early }: EarlyProps) {
  const plays = [
    { mark: 'sword', label: 'Invades', of: early.invaded },
    { mark: 'top', label: 'Lane swaps', of: early.lane_swapped },
  ] as const
  const rare = plays.filter((p) => seldom(p.of))
  return (
    <Block
      mark="camp"
      title="What else happens before 14:00?"
      lead="Past the line: more often than the league."
      sub="Invade: a player in the enemy jungle before the camps come. Lane swap: two or more players top from 1:40 to 3:00. History, not a forecast."
    >
      <Stats label="Early game">
        <Stat
          mark="grubs"
          label="Scuttle crabs"
          share={early.scuttles.team}
          league={early.scuttles.league}
          unit="crabs"
        />
        {plays
          .filter((p) => !seldom(p.of))
          .map(({ mark, label, of }) => (
            <Stat key={label} mark={mark} label={label} share={of.team} league={of.league} />
          ))}
      </Stats>
      {rare.length > 0 && (
        <p className="mt-3 text-label text-muted-foreground">
          Rare for them and for the league:{' '}
          {rare.map(({ label, of }) => `${label.toLowerCase()} ${shareText(of.team)}`).join(', ')}.
        </p>
      )}
    </Block>
  )
}
