import { createFileRoute } from '@tanstack/react-router'
import type { EconomyOut, GoldCurve, PerGame } from '@/api/generated'
import { useEconomy } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { solid } from '@/lib/rate'

export const Route = createFileRoute('/economy')({ component: Economy })

function Economy() {
  const { team, window } = Route.useSearch()
  const q = useEconomy(team, { window })
  const e = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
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
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        Games of 10:00 or longer · gold lead at 15:00 <span className="font-medium text-gold">{gold(e.gd15.shrunk)}</span>{' '}
        <span className="xn">
          {e.gd15.games.x}/{e.gd15.games.n} games
        </span>{' '}
        · ahead at 15:00 <Fg rate={e.gold.ahead.at_15} /> · ahead at 20:00 <Fg rate={e.gold.ahead.at_20} />
      </p>

      {trend && solid(e.gd15.games) && (
        <Section title="Plan for">
          <p className="border-y border-border py-2.5 font-semibold">{TREND[trend]}</p>
          <p className="mt-2 text-label text-faint">Gold lead is pulled toward the league's zero when they have few games. A verdict needs 10+ games and over 500 gold.</p>
        </Section>
      )}

      <Section title="Gold lead by minute" sub="Mean gold against the opponent, only minutes that 8+ games reached">
        <GoldChart g={e.gold} />
        <p className="mt-2 text-label text-faint">
          When ahead at 15:00 by 2,000+ gold they won <RateText rate={e.closes_when_ahead} />
        </p>
      </Section>

      <Section title="Lane gold at 15:00" sub="Mean gold against the opposing laner; the games are those with a value">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 text-right font-medium">Gold lead</th>
              <th className="py-1.5 text-right font-medium">Games</th>
            </tr>
          </thead>
          <tbody>
            {e.roles.map((r) => (
              <tr key={r.role} className="h-9 border-b border-border hover:bg-accent">
                <td className="capitalize">{r.role}</td>
                <td className="text-right font-medium text-gold">{r.gd15 === null ? '—' : gold(r.gd15)}</td>
                <td className="xn text-right">{r.games} games</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Creep score per minute at 15:00" sub="Each role's main player, pulled toward the league when they have few games">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 text-right font-medium">Them</th>
              <th className="py-1.5 text-right font-medium">League in role</th>
              <th className="py-1.5 text-right font-medium">Games</th>
              <th className="py-1.5 text-right font-medium">Note</th>
            </tr>
          </thead>
          <tbody>
            {e.players.map((p) => (
              <tr key={p.role} className="h-9 border-b border-border hover:bg-accent">
                <td className="capitalize">{p.role}</td>
                <td>{p.name}</td>
                <td className="text-right font-medium">{p.line.shrunk.toFixed(1)}</td>
                <td className="text-right text-muted-foreground">{p.line.league.toFixed(1)}</td>
                <td className="xn text-right">{p.games} games</td>
                <td className="text-right text-label text-muted-foreground">{p.off ? (p.line.shrunk > p.line.league ? 'Well above the league' : 'Well below the league') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Turret plates per game" sub="Plates they took and lost per game by lane, beside the league's per team-game">
        <table className="w-full border-collapse">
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
      </Section>
    </>
  )
}

function Plate({ lane, took, lost }: { lane: string; took: PerGame; lost: PerGame }) {
  return (
    <tr className="h-9 border-b border-border hover:bg-accent">
      <td className="capitalize">{lane}</td>
      <td className="text-right font-medium">{took.team.toFixed(1)}</td>
      <td className="text-right font-medium">{lost.team.toFixed(1)}</td>
      <td className="text-right text-muted-foreground">{took.league.toFixed(1)}</td>
      <td className="xn text-right">{took.games} games</td>
    </tr>
  )
}

function Fg({ rate }: { rate: EconomyOut['closes_when_ahead'] }) {
  return <RateText rate={rate} className="[&>span:first-child]:text-foreground" />
}

const W = 1056
const H = 240
const PAD = { l: 44, r: 24, t: 8, b: 22 }

/** Overall lead in gold, wins solid and losses dashed in neutral tones; no chart library. */
function GoldChart({ g }: { g: GoldCurve }) {
  const last = g.games.findLastIndex((n) => n >= 8)
  if (last < 1) return <p className="text-muted-foreground">Too few games to draw a curve.</p>
  const pick = (a: (number | null)[]) => a.slice(0, last + 1)
  const all = [pick(g.lead), pick(g.wins), pick(g.losses)]
  const vals = all.flat().filter((v): v is number => v !== null)
  const max = Math.max(...vals, 500)
  const min = Math.min(...vals, -500)
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / last
  const y = (v: number) => PAD.t + ((max - v) * (H - PAD.t - PAD.b)) / (max - min)
  const path = (a: (number | null)[]) =>
    a
      .map((v, i) => [v, i] as const)
      .filter(([v]) => v !== null)
      .map(([v, i], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v as number).toFixed(1)}`)
      .join('')
  const ticks = [max, 0, min].map((v) => Math.round(v / 500) * 500)
  const minutes = Array.from({ length: Math.floor((last + 1) / 5) }, (_, k) => (k + 1) * 5)
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Mean gold lead by minute, overall, in wins and in losses">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-line-strong' : 'stroke-border'} />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="fill-faint text-[11px]">
              {gold(t)}
            </text>
          </g>
        ))}
        {minutes.map((m) => (
          <text key={m} x={x(m - 1)} y={H - 6} textAnchor="middle" className="fill-faint text-[11px]">
            {m}:00
          </text>
        ))}
        <line x1={x(14)} x2={x(14)} y1={PAD.t} y2={H - PAD.b} className="stroke-line-strong" strokeDasharray="2 3" />
        <path d={path(pick(g.losses))} fill="none" className="stroke-muted-foreground" strokeDasharray="5 4" strokeWidth={1.5} />
        <path d={path(pick(g.wins))} fill="none" className="stroke-muted-foreground" strokeWidth={1.5} />
        <path d={path(pick(g.lead))} fill="none" className="stroke-gold" strokeWidth={2.25} />
      </svg>
      <p className="mt-2 flex gap-5 text-label text-muted-foreground">
        <span className="text-gold">Solid gold: all games</span>
        <span>Solid grey: wins</span>
        <span>Dashed grey: losses</span>
        <span className="xn">Wins {g.win_games[0]}, losses {g.loss_games[0]} games</span>
      </p>
    </>
  )
}
