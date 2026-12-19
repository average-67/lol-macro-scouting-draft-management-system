import { createFileRoute } from '@tanstack/react-router'
import type { FirstSide, MacroLine, ObjectivesOut, Rate, Turret } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { RateText } from '@/components/legacy/rate'
import { Card, Grid2, Section } from '@/components/legacy/section'
import {
  BarRows,
  CompareBars,
  Kpi,
  KpiStrip,
  TableWrap,
  VerdictBand,
} from '@/components/legacy/viz'
import { FilterBy, LolFilters } from '@/components/legacy/lol-filters'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useLegacySearch } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { clock } from '@/lib/text/format'
import { percent, solid, unitLabel } from '@/lib/stats/rate'

export const Route = createFileRoute('/teams/$team/objectives')({
  validateSearch: pageSearch(...PAGE_KEYS.objectives),
  component: Objectives,
})

const FIRST = {
  tower: 'turret',
  herald: 'herald',
  dragon: 'dragon',
  blood: 'blood',
  grubs: 'grubs',
} as const
const TURRET = (t: string) =>
  `${t.slice(0, -1) === 'bot' ? 'Bot' : t.startsWith('top') ? 'Top' : 'Mid'} lane, ${['outer', 'inner', 'inhibitor'][Number(t.slice(-1)) - 1]} turret`

function Objectives() {
  const { team, window, side } = useLegacySearch()
  const q = useObjectives(team, { window, side })
  const o = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead answer={o?.scope} />
      <LolFilters kinds={['window', 'side']} answer={o?.scope} />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} />}
    </>
  )
}

const THRESHOLD = 10

/** Their rate against the league's for their side mix: a verdict only when solid and 10+ points apart. */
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
const pct = (r: Rate) => (r.n ? (100 * r.x) / r.n : undefined)

function Body({ o }: { o: ObjectivesOut }) {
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
      <VerdictBand
        items={verdicts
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
        <Card
          title="When do turrets fall?"
          sub="Median time of each turret: they destroy it, the league destroys it, they lose theirs"
        >
          <Timeline turrets={o.turrets} />
        </Card>
        <Card
          title="Which turrets do they take?"
          sub="Games they destroyed it out of their games; the tick is the league's rate"
        >
          <BarRows
            items={o.turrets.map((t) => ({
              key: t.turret,
              label: TURRET(t.turret),
              rate: t.took,
              league: pct(t.league),
            }))}
          />
        </Card>
        <Card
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
        </Card>
        <Card
          title={`What did ${o.competition} ${o.season} winners have first?`}
          sub="Games the winner had it first, out of games where someone did"
        >
          <BarRows
            items={o.firsts.map((f) => ({
              key: f.first,
              label: <span className="first-letter:uppercase">{FIRST[f.first]}</span>,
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
        </Card>
      </Grid2>

      <Section
        title="Turrets"
        sub="Games they destroyed it and games they lost their own, with the median time"
      >
        <TableWrap>
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Turret</th>
                <th className="py-1.5 text-right font-medium">They took it</th>
                <th className="py-1.5 text-right font-medium">When</th>
                <th className="py-1.5 text-right font-medium">League took it</th>
                <th className="py-1.5 text-right font-medium">League when</th>
                <th className="py-1.5 text-right font-medium">They lost theirs</th>
                <th className="py-1.5 text-right font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {o.turrets.map((t) => (
                <tr key={t.turret} className="h-9 border-b border-border row-live">
                  <td>{TURRET(t.turret)}</td>
                  <td className="text-right">
                    <RateText rate={t.took} compact />
                  </td>
                  <td className="xn text-right">{clock(t.clock)}</td>
                  <td className="text-right text-muted-foreground">
                    <RateText rate={t.league} compact />
                  </td>
                  <td className="xn text-right">{clock(t.league_clock)}</td>
                  <td className="text-right">
                    <RateText rate={t.lost} compact />
                  </td>
                  <td className="xn text-right">{clock(t.lost_clock)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section
        title="First objectives, by side"
        sub="Games they took it first, beside the league on blue side and on red side"
      >
        <TableWrap>
          <table className="w-full min-w-[520px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Objective</th>
                <th className="py-1.5 text-right font-medium">Them</th>
                <th className="py-1.5 text-right font-medium">
                  League on{' '}
                  <FilterBy param="side" value="blue" name="blue side">
                    blue
                  </FilterBy>
                </th>
                <th className="py-1.5 text-right font-medium">
                  League on{' '}
                  <FilterBy param="side" value="red" name="red side">
                    red
                  </FilterBy>
                </th>
              </tr>
            </thead>
            <tbody>
              {firsts.map(({ name, side }) => (
                <tr key={name} className="h-9 border-b border-border row-live">
                  <td>{name.replace('the first ', 'First ')}</td>
                  <td className="text-right">
                    <RateText rate={side.took} />
                  </td>
                  <td className="text-right text-muted-foreground">
                    {side.league ? <RateText rate={side.league.blue} compact /> : '—'}
                  </td>
                  <td className="text-right text-muted-foreground">
                    {side.league ? <RateText rate={side.league.red} compact /> : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section title="Dragons and vision" sub="Their average per game beside the league's">
        <TableWrap>
          <table className="w-full min-w-[560px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Measure</th>
                <th className="py-1.5 text-right font-medium">Them</th>
                <th className="py-1.5 text-right font-medium">League</th>
                <th className="py-1.5 text-right font-medium">Games with a value</th>
                <th className="py-1.5 text-right font-medium">League team games</th>
              </tr>
            </thead>
            <tbody>
              <Line
                name="Dragon share"
                line={o.dragon_share}
                fmt={(v) => `${Math.round(v * 100)}%`}
              />
              <tr className="h-9 border-b border-border row-live">
                <td>Control wards past the halfway line</td>
                <td className="text-right">
                  <RateText rate={o.control_wards.placed} />
                </td>
                <td className="text-right text-muted-foreground">—</td>
                <td className="text-right text-muted-foreground">—</td>
                <td className="text-right text-muted-foreground">—</td>
              </tr>
              <Line
                name="Control wards bought per minute"
                line={o.control_wards}
                fmt={(v) => v.toFixed(2)}
              />
              <Line name="Vision score per minute" line={o.vision} fmt={(v) => v.toFixed(1)} />
              <Line
                name="Wards cleared per minute"
                line={o.wards_cleared}
                fmt={(v) => v.toFixed(2)}
              />
            </tbody>
          </table>
        </TableWrap>
      </Section>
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

/** One row per turret on a minutes axis: filled dot when they take it, hollow when the league does, red when they lose theirs. */
function Timeline({ turrets }: { turrets: Turret[] }) {
  const W = 560
  const L = 130
  const rowH = 26
  const times = turrets
    .flatMap((t) => [t.clock, t.league_clock, t.lost_clock])
    .filter((v): v is number => v != null)
  if (times.length === 0)
    return <p className="text-muted-foreground">Too few games to place turrets in time.</p>
  const lo = Math.floor(Math.min(...times) / 300) * 5
  const hi = Math.ceil(Math.max(...times) / 300) * 5
  const x = (sec: number) => L + ((sec / 60 - lo) / (hi - lo)) * (W - L - 30)
  const H = turrets.length * rowH + 28
  const ticks = Array.from({ length: Math.floor((hi - lo) / 5) + 1 }, (_, i) => lo + i * 5)
  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Median time each turret falls"
      >
        {ticks.map((m) => (
          <g key={m}>
            <line x1={x(m * 60)} x2={x(m * 60)} y1={0} y2={H - 20} className="stroke-border" />
            <text
              x={x(m * 60)}
              y={H - 6}
              textAnchor="middle"
              className="fill-muted-foreground text-[12px]"
            >
              {m}:00
            </text>
          </g>
        ))}
        {turrets.map((t, i) => {
          const cy = i * rowH + rowH / 2
          const dot = (
            sec: number | null | undefined,
            cls: string,
            label: string,
            r: Rate,
            hollow?: boolean,
          ) =>
            sec != null &&
            r.n > 0 && (
              <circle
                cx={x(sec)}
                cy={cy}
                r={5}
                className={hollow ? `fill-card ${cls}` : cls}
                strokeWidth={hollow ? 2 : 0}
              >
                <title>{`${TURRET(t.turret)}: ${label} at ${clock(sec)}, ${r.x}/${r.n} ${unitLabel(r.unit)}${r.thin ? ', few games' : ''}`}</title>
              </circle>
            )
          return (
            <g key={t.turret} opacity={t.took.thin ? 0.6 : 1}>
              <text x={0} y={cy + 4} className="fill-foreground text-[12px]">
                {TURRET(t.turret).replace(' turret', '').replace(' lane, ', ' ')}
              </text>
              {dot(t.league_clock, 'stroke-chart-3', 'league', t.league, true)}
              {dot(t.lost_clock, 'fill-side-2', 'they lose theirs', t.lost)}
              {dot(t.clock, 'fill-chart-1', 'they take it', t.took)}
            </g>
          )
        })}
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-foreground">
        <span>
          <span className="mr-1.5 inline-block size-2.5 rounded-full bg-chart-1" />
          They destroy it
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2.5 rounded-full border-2 border-chart-3" />
          League
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2.5 rounded-full bg-side-2" />
          They lose theirs
        </span>
      </p>
    </>
  )
}

function Line({ name, line, fmt }: { name: string; line: MacroLine; fmt: (v: number) => string }) {
  const value = line.games.thin ? line.shrunk : line.team
  return (
    <tr className="h-9 border-b border-border row-live">
      <td>{name}</td>
      <td className="text-right font-medium">{fmt(value)}</td>
      <td className="text-right text-muted-foreground">{fmt(line.league)}</td>
      <td className="text-right">
        <RateText rate={line.games} />
      </td>
      <td className="xn text-right">{line.league_games}</td>
    </tr>
  )
}
