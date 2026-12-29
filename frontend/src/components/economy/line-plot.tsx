import type { Share } from '@/api/generated'
import { Legend } from '@/components/shared/legend'
import { fraction, isSmall, xOfN } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

export type LinePoint = { label: string; own: number; league: number; games: Share }

type LinePlotProps = {
  label: string
  names: [own: string, league: string]
  points: LinePoint[]
  format: (value: number) => string
}

const ROOM = 0.18 // of the range, kept free above and below

/** One measure at a few moments, theirs as a full line and the league's as a dashed one. */
export function LinePlot({ label, names, points, format }: LinePlotProps) {
  const all = points.flatMap((p) => [p.own, p.league])
  const room = (Math.max(...all) - Math.min(...all)) * ROOM || 1
  const [low, high] = [Math.min(...all) - room, Math.max(...all) + room]
  const x = (i: number) => (100 * (i + 0.5)) / points.length
  const y = (value: number) => (100 * (high - value)) / (high - low)
  const path = (of: 'own' | 'league') => points.map((p, i) => `${x(i)},${y(p[of])}`).join(' ')
  const line = { fill: 'none', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' } as const
  return (
    <div className="flex flex-col only:h-full">
      <Legend
        items={[
          { name: names[0], look: 'bg-tone' },
          { name: names[1], look: 'bg-chart-5' },
        ]}
        few={points.some((p) => isSmall(p.games)) && 'games'}
      />
      <div className="relative min-h-48 grow">
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          <polygon
            points={`${x(0)},100 ${path('own')} ${x(points.length - 1)},100`}
            className="fill-tone/10"
          />
          <polyline
            points={path('league')}
            {...line}
            strokeDasharray="5 4"
            className="stroke-chart-5"
          />
          <polyline points={path('own')} {...line} className="stroke-tone" />
        </svg>
        <ul aria-label={label}>
          {points.map((p, i) => (
            <li
              key={p.label}
              tabIndex={0}
              data-tip={tip(
                `${p.label}: ${format(p.own)}`,
                `${names[1]}: ${format(p.league)}`,
                xOfN(p.games),
              )}
              className="group/point absolute inset-y-0 rounded-sm hover:bg-foreground/4 focus-visible:outline-2 focus-visible:outline-ring"
              style={{ left: `${(100 * i) / points.length}%`, width: `${100 / points.length}%` }}
            >
              <Dot at={y(p.league)} look="size-2 bg-chart-5" />
              <Dot
                at={y(p.own)}
                look={cn(
                  'size-3 bg-tone ring-4 ring-card group-hover/point:scale-125',
                  isSmall(p.games) && 'opacity-few',
                )}
              />
              <span
                className="absolute inset-x-0 -translate-y-[calc(100%+10px)] text-center font-label font-bold"
                style={{ top: `${y(Math.max(p.own, p.league))}%` }}
              >
                {format(p.own)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="grid auto-cols-fr grid-flow-col border-t border-border pt-2 text-center text-caption text-muted-foreground">
        {points.map((p) => (
          <span key={p.label}>
            {p.label}
            <span className="block text-faint">
              {fraction(p.games).replace('/', '/\u200b') /* may break here on a phone */}
            </span>
          </span>
        ))}
      </p>
    </div>
  )
}

type DotProps = { at: number; look: string }

const Dot = ({ at, look }: DotProps) => (
  <span
    aria-hidden
    className={cn('absolute left-1/2 -translate-1/2 rounded-full transition-[scale]', look)}
    style={{ top: `${at}%` }}
  />
)
