import { clock } from '@/components/viz/format'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { axisEnd, type EarlyMark } from './objective-data'

/** One lane per first objective: their median clock (filled) and the league's (hollow) on a game axis. */
export function EarlyLanes({ marks }: { marks: EarlyMark[] }) {
  if (marks.length === 0) return <p className="text-muted-foreground">Too few games for a clock.</p>
  const end = axisEnd(marks)
  const left = (s: number) => `${(Math.min(s, end) / end) * 100}%`
  const ticks = Array.from({ length: end / 300 + 1 }, (_, i) => i * 300)
  return (
    <ul className="grid gap-3" aria-label="Median time of each first objective">
      <li className="grid grid-cols-[7rem_1fr] gap-3 text-caption text-faint" aria-hidden>
        <span />
        <span className="relative h-4">
          {ticks.map((s) => (
            <span
              key={s}
              className="absolute -translate-x-1/2 tabular-nums"
              style={{ left: left(s) }}
            >
              {s / 60} min
            </span>
          ))}
        </span>
      </li>
      {marks.map((m) => (
        <li
          key={m.label}
          className={cn('grid gap-1', isSmall(m.sample) && 'text-faint')}
          aria-label={`${m.label}: ${clock(m.seconds)}, ${xOfN(m.sample)}${m.league == null ? '' : `, league ${clock(m.league)}`}`}
        >
          <div className="grid grid-cols-[7rem_1fr] items-center gap-3">
            <span>{m.label}</span>
            <span className="relative h-3 rounded-full bg-track" aria-hidden>
              {m.league != null && (
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-chart-2 bg-card"
                  style={{ left: left(m.league) }}
                />
              )}
              <span
                className={cn(
                  'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary',
                  isSmall(m.sample) && 'opacity-40',
                )}
                style={{ left: left(m.seconds) }}
              />
            </span>
          </div>
          <span className="pl-[7.75rem] text-caption tabular-nums text-muted-foreground">
            They <span className="num">{clock(m.seconds)}</span>{' '}
            <span className="xn">{xOfN(m.sample)}</span>
            {m.league != null && <>, league {clock(m.league)}</>}
          </span>
        </li>
      ))}
    </ul>
  )
}
