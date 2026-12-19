import { createFileRoute } from '@tanstack/react-router'
import type { EconomyOut, GoldCurve } from '@/api/generated'
import { useEconomy } from '@/api/generated'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { RateText } from '@/components/legacy/rate'
import { Card, Grid2, Section } from '@/components/legacy/section'
import {
  CompareBars,
  Kpi,
  KpiStat,
  KpiStrip,
  TableWrap,
  VerdictBand,
} from '@/components/legacy/viz'
import { LolFilters } from '@/components/legacy/lol-filters'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useLegacySearch } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { percent, solid } from '@/lib/stats/rate'

export const Route = createFileRoute('/teams/$team/economy')({
  validateSearch: pageSearch(...PAGE_KEYS.economy),
  component: Economy,
})

function Economy() {
  const { team, window, side } = useLegacySearch()
  const q = useEconomy(team, { window, side })
  const e = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead answer={e?.scope} />
      <LolFilters kinds={['window', 'side']} answer={e?.scope} />
      <Status pending={q.isPending} res={q.data} />
      {e && <Body e={e} />}
    </>
  )
}

const gold = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`
const TREND = {
  ahead: 'On average they lead in gold at 15:00: play to stop the early lead.',
  behind: 'On average they trail in gold at 15:00: they need the game to go long.',
  even: 'Their gold lead at 15:00 is small enough to call the early game even.',
} as const

function Body({ e }: { e: EconomyOut }) {
  const { gd15, gold: curve, closes_when_ahead: closes, outer_plates: plates } = e
  const trend = gd15?.trend
  const items: { lead: string; rest?: React.ReactNode }[] = []
  if (gd15 && trend && solid(gd15.games))
    items.push({
      lead: TREND[trend],
      rest: (
        <>
          Gold lead at 15:00 <span className="font-medium text-gold">{gold(gd15.shrunk)}</span>{' '}
          <span className="xn">
            {gd15.games.x}/{gd15.games.n} games
          </span>
          , pulled toward the league's zero when games are few.
        </>
      ),
    })
  if (solid(closes))
    items.push({
      lead: `When they lead by 2,000+ gold at 15:00 they win ${percent(closes)}% of those games.`,
      rest: <RateText rate={closes} />,
    })
  return (
    <>
      <VerdictBand items={items} empty="Too few games for a verdict on their early gold." />
      <KpiStrip>
        {gd15 && (
          <KpiStat
            label="Gold lead at 15:00"
            value={<span className="text-gold">{gold(gd15.shrunk)}</span>}
            n={`${gd15.games.x}/${gd15.games.n} games`}
            note="League: 0, gold is zero-sum"
          />
        )}
        {curve && <Kpi label="Ahead in gold at 15:00" rate={curve.ahead.at_15} />}
        {curve && <Kpi label="Ahead in gold at 20:00" rate={curve.ahead.at_20} />}
        {closes && <Kpi label="Won when 2,000+ ahead at 15:00" rate={closes} />}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Games of 10:00 or longer</p>

      <Grid2>
        <Card
          title="When do they pull ahead?"
          sub="Mean gold against the opponent by minute, only minutes that 8+ games reached"
        >
          <GoldChart g={curve} />
        </Card>
        <Card
          title="Which lane wins gold?"
          sub="Mean gold against the opposing laner at 15:00; the games are those with a value"
        >
          <LaneBars roles={e.roles} />
        </Card>
        <Card
          title="Who farms more than the league?"
          sub="Creep score per minute at 15:00, each role's main player, pulled toward the league when few games"
        >
          <ul className="space-y-4">
            {e.players.map((p) => (
              <CompareBars
                key={p.role}
                name={
                  <>
                    <span className="capitalize">{p.role}</span>, {p.name}
                  </>
                }
                them={p.line.shrunk}
                league={p.line.league}
                fmt={(v) => v.toFixed(1)}
                n={`${p.games} games`}
              />
            ))}
          </ul>
        </Card>
        {plates && (
          <Card
            title="How many plates do they take?"
            sub="One number for all three lanes, beside the league's; the games are those with a value"
          >
            <ul className="space-y-4">
              <CompareBars
                name="Outer-turret plates before 14:00, per game"
                them={plates.line.team}
                league={plates.line.league}
                fmt={(v) => v.toFixed(2)}
                n={`${plates.line.games.x}/${plates.line.games.n} games`}
              />
            </ul>
          </Card>
        )}
      </Grid2>

      <Section
        title="Lane gold at 15:00"
        sub="Mean gold against the opposing laner; the games are those with a value"
      >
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
                  <td className="text-right font-medium text-gold">
                    {r.gd15 === null ? '—' : gold(r.gd15)}
                  </td>
                  <td className="xn text-right">{r.games} games</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section
        title="Creep score per minute at 15:00"
        sub="Each role's main player, pulled toward the league when they have few games; Raw is their own average before that"
      >
        <TableWrap>
          <table className="w-full min-w-[560px] border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Role</th>
                <th className="py-1.5 font-medium">Player</th>
                <th className="py-1.5 text-right font-medium">Them</th>
                <th className="py-1.5 text-right font-medium">Raw</th>
                <th className="py-1.5 text-right font-medium">League in role</th>
                <th className="py-1.5 text-right font-medium">Games</th>
              </tr>
            </thead>
            <tbody>
              {e.players.map((p) => (
                <tr key={p.role} className="h-9 border-b border-border row-live">
                  <td className="capitalize">{p.role}</td>
                  <td>{p.name}</td>
                  <td className="text-right font-medium">{p.line.shrunk.toFixed(1)}</td>
                  <td className="text-right text-muted-foreground">
                    {p.cs_min === null ? 'under 2 games' : p.cs_min.toFixed(1)}
                  </td>
                  <td className="text-right text-muted-foreground">{p.line.league.toFixed(1)}</td>
                  <td className="xn text-right">{p.games} games</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>
    </>
  )
}

/** Gold lead per role, bars growing from a centre line: right is ahead, left behind. */
function LaneBars({ roles }: { roles: EconomyOut['roles'] }) {
  const max = Math.max(...roles.map((r) => Math.abs(r.gd15 ?? 0)), 100)
  return (
    <ul className="space-y-3">
      {roles.map((r) => (
        <li
          key={r.role}
          className="grid grid-cols-[4.5rem_1fr_6rem] items-center gap-3"
          title={`${r.gd15 === null ? 'no value' : gold(r.gd15)} gold over ${r.games} games`}
        >
          <span className="capitalize">{r.role}</span>
          <span className="relative block h-2.5 rounded-[2px] bg-track">
            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-border" />
            {r.gd15 !== null && (
              <span
                className="bar-fill absolute h-full"
                style={{
                  background: r.gd15 >= 0 ? 'var(--chart-3)' : 'var(--side-2)',
                  width: `${(50 * Math.abs(r.gd15)) / max}%`,
                  [r.gd15 >= 0 ? 'left' : 'right']: '50%',
                  transformOrigin: r.gd15 >= 0 ? 'left' : 'right',
                }}
              />
            )}
          </span>
          <span className="text-right">
            <span className="font-medium text-gold">{r.gd15 === null ? '—' : gold(r.gd15)}</span>{' '}
            <span className="xn">{r.games} games</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Gold lead by minute: all games, wins and losses; the 15:00 mark is dashed. Recharts, token colours only. */
function GoldChart({ g }: { g: GoldCurve | null }) {
  if (!g) return <p className="text-muted-foreground">Too few games to draw a curve.</p>
  const last = g.games.findLastIndex((n) => n >= 8)
  if (last < 1) return <p className="text-muted-foreground">Too few games to draw a curve.</p>
  const data = Array.from({ length: last + 1 }, (_, i) => ({
    minute: i + 1,
    lead: g.lead[i],
    wins: g.wins[i],
    losses: g.losses[i],
    games: g.games[i],
  }))
  return (
    <>
      <div
        role="img"
        aria-label="Mean gold lead by minute, overall, in wins and in losses"
        className="h-64"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="minute"
              tickFormatter={(m) => `${m}:00`}
              stroke="var(--border)"
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              interval={4}
            />
            <YAxis
              tickFormatter={(v) => gold(v)}
              stroke="var(--border)"
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              width={52}
            />
            <ReferenceLine y={0} stroke="var(--line-strong)" />
            <ReferenceLine x={15} stroke="var(--line-strong)" strokeDasharray="2 3" />
            <Tooltip
              cursor={{ stroke: 'var(--line-strong)' }}
              content={({ payload }) => {
                const d = payload?.[0]?.payload as (typeof data)[number] | undefined
                if (!d) return null
                return (
                  <div className="rounded-md border border-border bg-card p-2 text-label shadow-3">
                    <div className="font-medium">
                      {d.minute}:00, <span className="xn">{d.games} games</span>
                    </div>
                    <div>All games: {gold(d.lead ?? 0)}</div>
                    <div>
                      Wins: {gold(d.wins ?? 0)}{' '}
                      <span className="xn">{g.win_games[d.minute - 1]} games</span>
                    </div>
                    <div>
                      Losses: {gold(d.losses ?? 0)}{' '}
                      <span className="xn">{g.loss_games[d.minute - 1]} games</span>
                    </div>
                  </div>
                )
              }}
            />
            <Line
              dataKey="losses"
              stroke="var(--side-2)"
              strokeDasharray="5 4"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="wins"
              stroke="var(--chart-3)"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="lead"
              stroke="var(--brand)"
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 text-label text-muted-foreground">
        <span className="text-gold">Gold: all games</span>
        <span>Teal: wins</span>
        <span className="text-side-2">Dashed red: losses</span>
        <span className="xn">
          Wins {g.win_games[0]}, losses {g.loss_games[0]} games
        </span>
      </p>
    </>
  )
}
