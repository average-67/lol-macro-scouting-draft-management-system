import type { Share, Turret } from '@/api/generated'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { clock } from '@/lib/text/format'
import { TURRET } from './objective-data'

export function Timeline({ turrets }: { turrets: Turret[] }) {
  const W = 560
  const L = 130
  const rowH = 26
  const times = turrets
    .flatMap((t) => [t.clock_s, t.league_clock_s, t.lost_clock_s])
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
            r: Share,
            hollow?: boolean,
          ) =>
            sec != null &&
            r.total > 0 && (
              <circle
                cx={x(sec)}
                cy={cy}
                r={5}
                className={hollow ? `fill-card ${cls}` : cls}
                strokeWidth={hollow ? 2 : 0}
              >
                <title>{`${TURRET(t.turret)}: ${label} at ${clock(sec)}, ${xOfN(r)}${isSmall(r) ? ', few games' : ''}`}</title>
              </circle>
            )
          return (
            <g key={t.turret} opacity={isSmall(t.took) ? 0.6 : 1}>
              <text x={0} y={cy + 4} className="fill-foreground text-[12px]">
                {TURRET(t.turret).replace(' turret', '').replace(' lane, ', ' ')}
              </text>
              {dot(t.league_clock_s, 'stroke-chart-2', 'league', t.league, true)}
              {dot(t.lost_clock_s, 'fill-negative', 'they lose theirs', t.lost)}
              {dot(t.clock_s, 'fill-chart-1', 'they take it', t.took)}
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
          <span className="mr-1.5 inline-block size-2.5 rounded-full border-2 border-chart-2" />
          League
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2.5 rounded-full bg-negative" />
          They lose theirs
        </span>
      </p>
    </>
  )
}
