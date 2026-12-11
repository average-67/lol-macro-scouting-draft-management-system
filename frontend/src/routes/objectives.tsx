import { createFileRoute } from '@tanstack/react-router'
import type { FirstSide, MacroLine, ObjectivesOut, Rate, Turret } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { BarRows, Kpi, KpiStrip, TableWrap, VerdictBand } from '@/components/scout/viz'
import { PageHead, Status } from '@/components/scout/shell'
import { clock } from '@/lib/format'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/objectives')({ component: Objectives })

const FIRST = { tower: 'turret', herald: 'herald', dragon: 'dragon', blood: 'blood', grubs: 'grubs' } as const
const TURRET = (t: string) => `${t.slice(0, -1) === 'bot' ? 'Bot' : t.startsWith('top') ? 'Top' : 'Mid'} lane, ${['outer', 'inner', 'inhibitor'][Number(t.slice(-1)) - 1]} turret`

function Objectives() {
  const { team, window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {o && <Body o={o} />}
    </>
  )
}

const THRESHOLD = 10

/** Their rate against the league's for their side mix: a verdict only when solid and 10+ points apart. */
function verdict(name: string, s: FirstSide) {
  const lg = s.league_for_sides
  if (!solid(s.took) || !lg) return null
  const diff = percent(s.took) - Math.round(lg.share * 100)
  if (Math.abs(diff) < THRESHOLD) return null
  return { lead: `They take ${name} ${diff > 0 ? 'more' : 'less'} often than the league.`, rate: s.took }
}

const leagueShare = (s: FirstSide) => (s.league_for_sides ? 100 * s.league_for_sides.share : undefined)
const pct = (r: Rate) => (r.n && !r.hidden ? (100 * r.x) / r.n : undefined)

function Body({ o }: { o: ObjectivesOut }) {
  const firsts = [{ name: 'the first turret', side: { first: 'tower', took: o.first_turret.took, league_for_sides: o.first_turret.league_for_sides } as FirstSide }, ...o.first_takes.map((s) => ({ name: `the first ${FIRST[s.first]}`, side: s }))]
  const verdicts = firsts.flatMap(({ name, side }) => verdict(name, side) ?? [])
  return (
    <>
      <VerdictBand
        kicker="Plan for"
        items={verdicts.slice(0, 3).map((v) => ({ lead: v.lead, rest: <RateText rate={v.rate} /> }))}
        empty="They take the first objectives about as often as the league does."
      />
      <KpiStrip>
        {firsts.map(({ name, side }) => (
          <Kpi key={name} label={name.replace('the first ', 'First ')} rate={side.took} leaguePct={leagueShare(side)} note="League for their side mix" />
        ))}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">
        Games of 10:00 or longer, against {o.league} {o.season} teams · median first turret {clock(o.first_turret.clock)}, the league {clock(o.first_turret.league_clock)}
      </p>

      <Grid2>
        <Card title="When do turrets fall?" sub="Median time of each turret: they destroy it, the league destroys it, they lose theirs">
          <Timeline turrets={o.turrets} />
        </Card>
        <Card title="Which turrets do they take?" sub="Games they destroyed it out of their games; the tick is the league's rate">
          <BarRows items={o.turrets.map((t) => ({ key: t.turret, label: TURRET(t.turret), rate: t.took, league: pct(t.league) }))} />
        </Card>
        <Card title="Where do they differ on dragons and vision?" sub="Their average per game against the league's, pulled toward the league when they have few games">
          <ul className="space-y-4">
            <Compare name="Dragon share" line={o.dragon_share} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Compare name="Control wards past the halfway line" line={o.control_wards} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Compare name="Vision score per minute" line={o.vision} fmt={(v) => v.toFixed(1)} />
            <Compare name="Wards cleared per minute" line={o.wards_cleared} fmt={(v) => v.toFixed(2)} />
          </ul>
        </Card>
        <Card title={`What did ${o.league} ${o.season} winners have first?`} sub="Games the winner had it first, out of games where someone did">
          <BarRows items={o.firsts.map((f) => ({ key: f.first, label: <span className="first-letter:uppercase">{FIRST[f.first]}</span>, rate: f.rate }))} />
          <p className="mt-4 text-muted-foreground">
            Blue side won <RateText rate={o.blue_wins.rate} /> over {o.blue_wins.series_count} series.{' '}
            {o.blue_wins.verdict === 'within_chance'
              ? 'No more often than chance would explain.'
              : `${o.blue_wins.verdict === 'blue' ? 'Blue' : 'Red'} side wins more often than chance would explain.`}
          </p>
        </Card>
      </Grid2>

      <Section title="Turrets" sub="Games they destroyed it and games they lost their own, with the median time">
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

      <Section title="First objectives, by side" sub="Games they took it first, beside the league on blue side and on red side">
        <TableWrap>
        <table className="w-full min-w-[520px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Objective</th>
              <th className="py-1.5 text-right font-medium">Them</th>
              <th className="py-1.5 text-right font-medium">League on blue</th>
              <th className="py-1.5 text-right font-medium">League on red</th>
            </tr>
          </thead>
          <tbody>
            {firsts.map(({ name, side }) => (
              <tr key={name} className="h-9 border-b border-border row-live">
                <td>{name.replace('the first ', 'First ')}</td>
                <td className="text-right">
                  <RateText rate={side.took} />
                </td>
                <td className="text-right text-muted-foreground">{side.league_for_sides ? <RateText rate={side.league_for_sides.blue} compact /> : '—'}</td>
                <td className="text-right text-muted-foreground">{side.league_for_sides ? <RateText rate={side.league_for_sides.red} compact /> : '—'}</td>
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
              <th className="py-1.5 text-right font-medium">League team-games</th>
            </tr>
          </thead>
          <tbody>
            <Line name="Dragon share" line={o.dragon_share} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Line name="Control wards past the halfway line" line={o.control_wards} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Line name="Vision score per minute" line={o.vision} fmt={(v) => v.toFixed(1)} />
            <Line name="Wards cleared per minute" line={o.wards_cleared} fmt={(v) => v.toFixed(2)} />
          </tbody>
        </table>
        </TableWrap>
      </Section>
    </>
  )
}

/** Them against the league on one measure, two bars on a shared scale. */
function Compare({ name, line, fmt }: { name: string; line: MacroLine; fmt: (v: number) => string }) {
  const value = line.games.thin ? line.shrunk : line.team
  const max = Math.max(value, line.league, 1e-9)
  return (
    <li title={`${fmt(value)} over ${line.games.x}/${line.games.n} games; league ${fmt(line.league)} over ${line.league_games} team-games`}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span>{name}</span>
        <span className="xn">
          {line.games.x}/{line.games.n} games
        </span>
      </div>
      {[
        ['Them', value, 'var(--chart-1)'],
        ['League', line.league, 'var(--chart-3)'],
      ].map(([who, v, colour]) => (
        <div key={who as string} className="mt-1 grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 text-label">
          <span className="text-muted-foreground">{who as string}</span>
          <span className="block h-2 rounded-[2px] bg-track">
            <span className="bar-fill block h-full" style={{ width: `${(100 * (v as number)) / max}%`, background: colour as string }} />
          </span>
          <span className="text-right font-medium">{fmt(v as number)}</span>
        </div>
      ))}
    </li>
  )
}

/** One row per turret on a minutes axis: filled dot when they take it, hollow when the league does, red when they lose theirs. */
function Timeline({ turrets }: { turrets: Turret[] }) {
  const W = 560
  const L = 130
  const rowH = 26
  const times = turrets.flatMap((t) => [t.clock, t.league_clock, t.lost_clock]).filter((v): v is number => v != null)
  if (times.length === 0) return <p className="text-muted-foreground">Too few games to place turrets in time.</p>
  const lo = Math.floor(Math.min(...times) / 300) * 5
  const hi = Math.ceil(Math.max(...times) / 300) * 5
  const x = (sec: number) => L + ((sec / 60 - lo) / (hi - lo)) * (W - L - 30)
  const H = turrets.length * rowH + 28
  const ticks = Array.from({ length: Math.floor((hi - lo) / 5) + 1 }, (_, i) => lo + i * 5)
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Median time each turret falls">
        {ticks.map((m) => (
          <g key={m}>
            <line x1={x(m * 60)} x2={x(m * 60)} y1={0} y2={H - 20} className="stroke-border" />
            <text x={x(m * 60)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[12px]">
              {m}:00
            </text>
          </g>
        ))}
        {turrets.map((t, i) => {
          const cy = i * rowH + rowH / 2
          const dot = (sec: number | null | undefined, cls: string, label: string, r: Rate, hollow?: boolean) =>
            sec != null && !r.hidden && r.n > 0 && (
              <circle cx={x(sec)} cy={cy} r={5} className={hollow ? `fill-card ${cls}` : cls} strokeWidth={hollow ? 2 : 0}>
                <title>{`${TURRET(t.turret)}: ${label} at ${clock(sec)} · ${r.x}/${r.n} ${r.unit}${r.thin ? ' · few games' : ''}`}</title>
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
        <span><span className="mr-1.5 inline-block size-2.5 rounded-full bg-chart-1" />They destroy it</span>
        <span><span className="mr-1.5 inline-block size-2.5 rounded-full border-2 border-chart-3" />League</span>
        <span><span className="mr-1.5 inline-block size-2.5 rounded-full bg-side-2" />They lose theirs</span>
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
