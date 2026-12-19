import type { EconomyOut, GoldCurve } from '@/api/generated'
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
import { gold } from './gold'

export function LaneBars({ roles }: { roles: EconomyOut['roles'] }) {
  const max = Math.max(...roles.map((r) => Math.abs(r.gd15 ?? 0)), 100)
  return (
    <ul className="space-y-3">
      {roles.map((r) => (
        <li
          key={r.role}
          className="grid grid-cols-[4.5rem_1fr_7.5rem] items-center gap-3"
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

export function GoldChart({ g }: { g: GoldCurve | null }) {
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
