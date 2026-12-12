import { createFileRoute } from '@tanstack/react-router'
import type { EconomyOut, GoldCurve, PerGame } from '@/api/generated'
import { useEconomy } from '@/api/generated'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { CompareBars, Kpi, KpiStat, KpiStrip, TableWrap, VerdictBand } from '@/components/scout/viz'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/economy')({ component: Economy })

function Economy() {
  const { team, window, side } = Route.useSearch()
  const q = useEconomy(team, { window, side })
  const e = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead answer={e?.window} />
      <LolFilters kinds={['window', 'side']} macro answer={e?.window} />
      <Status pending={q.isPending} res={q.data} />
      {e && <Body e={e} />}
    </>
  )
}

const gold = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`
const TREND = {
  ahead: 'They are usually ahead in gold at 15:00: play to stop the early lead.',
  behind: 'They are usually behind in gold at 15:00: they need the game to go long.',
  even: 'Their gold at 15:00 is even with the league: no early edge to plan around.',
} as const

function Body({ e }: { e: EconomyOut }) {
  const trend = e.gd15.trend
  const items: { lead: string; rest?: React.ReactNode }[] = []
  if (trend && solid(e.gd15.games))
    items.push({
      lead: TREND[trend],
      rest: (
        <>
          Gold lead at 15:00 <span className="font-medium text-gold">{gold(e.gd15.shrunk)}</span> <span className="xn">{e.gd15.games.x}/{e.gd15.games.n} games</span>, pulled toward the league's zero when games are few.
        </>
      ),
    })
  if (solid(e.closes_when_ahead))
    items.push({ lead: `When they lead by 2,000+ gold at 15:00 they win ${percent(e.closes_when_ahead)}% of those games.`, rest: <RateText rate={e.closes_when_ahead} /> })
  return (
    <>
      <VerdictBand items={items} empty="No early gold edge to plan around: too few games or even with the league." />
      <KpiStrip>
        <KpiStat label="Gold lead at 15:00" value={<span className="text-gold">{gold(e.gd15.shrunk)}</span>} n={`${e.gd15.games.x}/${e.gd15.games.n} games`} note="League: 0, gold is zero-sum" />
        <Kpi label="Ahead in gold at 15:00" rate={e.gold.ahead.at_15} />
        <Kpi label="Ahead in gold at 20:00" rate={e.gold.ahead.at_20} />
        <Kpi label="Won when 2,000+ ahead at 15:00" rate={e.closes_when_ahead} />
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Games of 10:00 or longer</p>

      <Grid2>
        <Card title="When do they pull ahead?" sub="Mean gold against the opponent by minute, only minutes that 8+ games reached">
          <GoldChart g={e.gold} />
        </Card>
        <Card title="Which lane wins gold?" sub="Mean gold against the opposing laner at 15:00; the games are those with a value">
          <LaneBars roles={e.roles} />
        </Card>
        <Card title="Who farms more than the league?" sub="Creep score per minute at 15:00, each role's main player, pulled toward the league when few games">
          <ul className="space-y-4">
            {e.players.map((p) => (
              <CompareBars
                key={p.role}
                name={<><span className="capitalize">{p.role}</span>, {p.name}</>}
                them={p.line.shrunk}
                league={p.line.league}
                fmt={(v) => v.toFixed(1)}
                n={`${p.games} games`}
                note={p.off ? (p.line.shrunk > p.line.league ? 'Well above the league' : 'Well below the league') : undefined}
              />
            ))}
          </ul>
        </Card>
        <Card title="Do they win or lose turret plates?" sub="Plates per game by lane: taken and lost, beside the league's per team-game">
          <ul className="space-y-4">
            {(['top', 'mid', 'bot'] as const).flatMap((l) => [
              <CompareBars key={`${l}t`} name={`${LANE[l]}: plates they took`} them={e.plates[l].team} league={e.plates[l].league} fmt={(v) => v.toFixed(1)} n={`${e.plates[l].games} games`} />,
              <CompareBars key={`${l}l`} name={`${LANE[l]}: plates they lost`} them={e.plates_lost[l].team} league={e.plates_lost[l].league} fmt={(v) => v.toFixed(1)} n={`${e.plates_lost[l].games} games`} />,
            ])}
          </ul>
        </Card>
      </Grid2>

      <Section title="Lane gold at 15:00" sub="Mean gold against the opposing laner; the games are those with a value">
        <TableWrap>
          <table className="w-full min-w-[420px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Role</th>
                <th className="py-1.5 text-right font-medium">Gold lead</th>
                <th className="py-1.5 text-right font-medium">Games</th>
              </tr>
            </thead>
            <tbody>
              {e.roles.map((r) => (
                <tr key={r.role} className="h-9 border-b border-border row-live">
                  <td className="capitalize">{r.role}</td>
                  <td className="text-right font-medium text-gold">{r.gd15 === null ? '—' : gold(r.gd15)}</td>
                  <td className="xn text-right">{r.games} games</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section title="Creep score per minute at 15:00" sub="Each role's main player, pulled toward the league when they have few games; Raw is their own average before that">
        <TableWrap>
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Role</th>
                <th className="py-1.5 font-medium">Player</th>
                <th className="py-1.5 text-right font-medium">Them</th>
                <th className="py-1.5 text-right font-medium">Raw</th>
                <th className="py-1.5 text-right font-medium">League in role</th>
                <th className="py-1.5 text-right font-medium">Games</th>
                <th className="py-1.5 text-right font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {e.players.map((p) => (
                <tr key={p.role} className="h-9 border-b border-border row-live">
                  <td className="capitalize">{p.role}</td>
                  <td>{p.name}</td>
                  <td className="text-right font-medium">{p.line.shrunk.toFixed(1)}</td>
                  <td className="text-right text-muted-foreground">{p.cs_min === null ? 'under 2 games' : p.cs_min.toFixed(1)}</td>
                  <td className="text-right text-muted-foreground">{p.line.league.toFixed(1)}</td>
                  <td className="xn text-right">{p.games} games</td>
                  <td className="text-right text-label text-muted-foreground">{p.off ? (p.line.shrunk > p.line.league ? 'Well above the league' : 'Well below the league') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section title="Turret plates per game" sub="Plates they took and lost per game by lane, beside the league's per team-game">
        <TableWrap>
          <table className="w-full min-w-[480px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Lane</th>
                <th className="py-1.5 text-right font-medium">Took</th>
                <th className="py-1.5 text-right font-medium">Lost</th>
                <th className="py-1.5 text-right font-medium">League</th>
                <th className="py-1.5 text-right font-medium">Games</th>
              </tr>
            </thead>
            <tbody>
              {(['top', 'mid', 'bot'] as const).map((l) => (
                <Plate key={l} lane={l} took={e.plates[l]} lost={e.plates_lost[l]} />
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>
    </>
  )
}

const LANE = { top: 'Top', mid: 'Mid', bot: 'Bot' } as const

/** Gold lead per role, bars growing from a centre line: right is ahead, left behind. */
function LaneBars({ roles }: { roles: EconomyOut['roles'] }) {
  const max = Math.max(...roles.map((r) => Math.abs(r.gd15 ?? 0)), 100)
  return (
    <ul className="space-y-3">
      {roles.map((r) => (
        <li key={r.role} className="grid grid-cols-[4.5rem_1fr_6rem] items-center gap-3" title={`${r.gd15 === null ? 'no value' : gold(r.gd15)} gold over ${r.games} games`}>
          <span className="capitalize">{r.role}</span>
          <span className="relative block h-2.5 rounded-[2px] bg-track">
            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-border" />
            {r.gd15 !== null && (
              <span
                className="bar-fill absolute h-full"
                style={{ background: r.gd15 >= 0 ? 'var(--chart-3)' : 'var(--side-2)', width: `${(50 * Math.abs(r.gd15)) / max}%`, [r.gd15 >= 0 ? 'left' : 'right']: '50%', transformOrigin: r.gd15 >= 0 ? 'left' : 'right' }}
              />
            )}
          </span>
          <span className="text-right">
            <span className="font-medium text-gold">{r.gd15 === null ? '—' : gold(r.gd15)}</span> <span className="xn">{r.games} games</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function Plate({ lane, took, lost }: { lane: string; took: PerGame; lost: PerGame }) {
  return (
    <tr className="h-9 border-b border-border row-live">
      <td className="capitalize">{lane}</td>
      <td className="text-right font-medium">{took.team.toFixed(1)}</td>
      <td className="text-right font-medium">{lost.team.toFixed(1)}</td>
      <td className="text-right text-muted-foreground">{took.league.toFixed(1)}</td>
      <td className="xn text-right">{took.games} games</td>
    </tr>
  )
}

/** Gold lead by minute: all games, wins and losses; the 15:00 mark is dashed. Recharts, token colours only. */
function GoldChart({ g }: { g: GoldCurve }) {
  const last = g.games.findLastIndex((n) => n >= 8)
  if (last < 1) return <p className="text-muted-foreground">Too few games to draw a curve.</p>
  const data = Array.from({ length: last + 1 }, (_, i) => ({ minute: i + 1, lead: g.lead[i], wins: g.wins[i], losses: g.losses[i], games: g.games[i] }))
  return (
    <>
      <div role="img" aria-label="Mean gold lead by minute, overall, in wins and in losses" className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="minute" tickFormatter={(m) => `${m}:00`} stroke="var(--border)" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} interval={4} />
            <YAxis tickFormatter={(v) => gold(v)} stroke="var(--border)" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} width={52} />
            <ReferenceLine y={0} stroke="var(--line-strong)" />
            <ReferenceLine x={15} stroke="var(--line-strong)" strokeDasharray="2 3" />
            <Tooltip
              cursor={{ stroke: 'var(--line-strong)' }}
              content={({ payload }) => {
                const d = payload?.[0]?.payload as (typeof data)[number] | undefined
                if (!d) return null
                return (
                  <div className="rounded-md border border-border bg-card p-2 text-label shadow-3">
                    <div className="font-medium">{d.minute}:00, <span className="xn">{d.games} games</span></div>
                    <div>All games: {gold(d.lead ?? 0)}</div>
                    <div>Wins: {gold(d.wins ?? 0)} <span className="xn">{g.win_games[d.minute - 1]} games</span></div>
                    <div>Losses: {gold(d.losses ?? 0)} <span className="xn">{g.loss_games[d.minute - 1]} games</span></div>
                  </div>
                )
              }}
            />
            <Line dataKey="losses" stroke="var(--side-2)" strokeDasharray="5 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            <Line dataKey="wins" stroke="var(--chart-3)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            <Line dataKey="lead" stroke="var(--brand)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 text-label text-muted-foreground">
        <span className="text-gold">Gold: all games</span>
        <span>Teal: wins</span>
        <span className="text-side-2">Dashed red: losses</span>
        <span className="xn">Wins {g.win_games[0]}, losses {g.loss_games[0]} games</span>
      </p>
    </>
  )
}
