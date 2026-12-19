import type { FirstSide, MacroLine, ObjectivesOut } from '@/api/generated'
import { FilterBy } from '@/components/filters/page-filters'
import { BarList, CompareBars } from '@/components/shared/bars'
import { Block, Grid2, KpiStrip, Verdict } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { Kpi } from '@/components/shared/viz'
import { percent, solid } from '@/lib/stats/rate'
import { capitalise, clock } from '@/lib/text/format'
import { FIRST, TURRET } from './objective-data'
import { FirstsTable, TurretTable, VisionTable } from './objectives-tables'
import { Timeline } from './timeline'

const THRESHOLD = 10

function verdict(name: string, s: FirstSide) {
  const lg = s.league
  if (!solid(s.took) || !lg) return null
  const diff = percent(s.took) - Math.round(lg.share * 100)
  if (Math.abs(diff) < THRESHOLD) return null
  return {
    lead: `They take ${name} ${diff > 0 ? 'more' : 'less'} often than the league.`,
    rate: s.took,
  }
}

const leagueShare = (s: FirstSide) => (s.league ? 100 * s.league.share : undefined)

export function Body({ o }: { o: ObjectivesOut }) {
  const firsts = [
    {
      name: 'the first turret',
      side: {
        first: 'tower' as const,
        took: o.first_turret.took,
        league: o.first_turret.league,
        evidence: o.first_turret.evidence,
      },
    },
    ...o.first_takes.map((s) => ({ name: `the first ${FIRST[s.first]}`, side: s })),
  ]
  const verdicts = firsts.flatMap(({ name, side }) => verdict(name, side) ?? [])
  return (
    <>
      <Verdict
        lines={verdicts
          .slice(0, 3)
          .map((v) => ({ lead: v.lead, rest: <RateText rate={v.rate} /> }))}
        empty="They take the first objectives about as often as the league does."
      />
      <KpiStrip>
        {firsts.map(({ name, side }) => (
          <Kpi
            key={name}
            label={name.replace('the first ', 'First ')}
            rate={side.took}
            leaguePct={leagueShare(side)}
            note="League for their side mix"
          />
        ))}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">
        Games of 10:00 or longer, against {o.competition} {o.season} teams. Median first turret{' '}
        {clock(o.first_turret.clock)}, the league {clock(o.first_turret.league_clock)}
      </p>

      <Grid2>
        <Block
          title="When do turrets fall?"
          sub="Median time of each turret: they destroy it, the league destroys it, they lose theirs"
        >
          <Timeline turrets={o.turrets} />
        </Block>
        <Block
          title="Which turrets do they take?"
          sub="Games they destroyed it out of their games; the tick is the league's rate"
        >
          <BarList
            items={o.turrets.map((t) => ({
              key: t.turret,
              label: TURRET(t.turret),
              rate: t.took,
              ref: t.league,
            }))}
          />
        </Block>
        <Block
          title="Where do they differ on dragons and vision?"
          sub="Their average per game against the league's, pulled toward the league when they have few games"
        >
          <ul className="space-y-4">
            <Compare
              name="Dragon share"
              line={o.dragon_share}
              fmt={(v) => `${Math.round(v * 100)}%`}
            />
            <li className="flex items-baseline justify-between gap-3">
              <span>Control wards past the halfway line</span>
              <RateText rate={o.control_wards.placed} />
            </li>
            <Compare
              name="Control wards bought per minute"
              line={o.control_wards}
              fmt={(v) => v.toFixed(2)}
            />
            <Compare name="Vision score per minute" line={o.vision} fmt={(v) => v.toFixed(1)} />
            <Compare
              name="Wards cleared per minute"
              line={o.wards_cleared}
              fmt={(v) => v.toFixed(2)}
            />
          </ul>
        </Block>
        <Block
          title={`What did ${o.competition} ${o.season} winners have first?`}
          sub="Games the winner had it first, out of games where someone did"
        >
          <BarList
            items={o.firsts.map((f) => ({
              key: f.first,
              label: capitalise(FIRST[f.first]),
              rate: f.rate,
            }))}
          />
          <p className="mt-4 text-muted-foreground">
            <FilterBy param="side" value="blue" name="blue side">
              Blue side
            </FilterBy>{' '}
            won <RateText rate={o.blue_wins.rate} /> over {o.blue_wins.series_count} series.{' '}
            {o.blue_wins.verdict === 'within_chance'
              ? 'No more often than chance would explain.'
              : `${o.blue_wins.verdict === 'blue' ? 'Blue' : 'Red'} side wins more often than chance would explain.`}
          </p>
        </Block>
      </Grid2>

      <TurretTable turrets={o.turrets} />
      <FirstsTable firsts={firsts} />
      <VisionTable o={o} />
    </>
  )
}

function Compare({
  name,
  line,
  fmt,
}: {
  name: string
  line: MacroLine
  fmt: (v: number) => string
}) {
  return (
    <CompareBars
      name={name}
      them={line.games.thin ? line.shrunk : line.team}
      league={line.league}
      fmt={fmt}
      n={`${line.games.x}/${line.games.n} games`}
    />
  )
}
