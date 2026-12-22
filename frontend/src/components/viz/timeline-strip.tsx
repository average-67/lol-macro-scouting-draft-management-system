import type { ReactNode } from 'react'
import { clock } from './format'
import type { Share } from '@/api/generated'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type TimelineMark = { label: string; seconds: number; sample: Share; icon?: ReactNode }

const W = 340
const AXES = {
  game: {
    end: 900,
    ticks: [0, 300, 600, 900],
    tick: (s: number) => `${s / 60} min`,
    title: 'Timeline, 0 to 15 minutes',
  },
  round: {
    end: 100,
    ticks: [0, 25, 50, 75, 100],
    tick: (s: number) => `${s} s`,
    title: 'Timeline, 0 to 100 seconds',
  },
}

/** Marks on a 0 to 15 minute axis (axis 'round': 0 to 100 seconds): when the team usually does it, from how many samples. */
export function TimelineStrip({
  marks,
  unit = 'games',
  axis = 'game',
  end,
  title,
  onPick,
}: {
  marks: TimelineMark[]
  unit?: string
  axis?: 'game' | 'round'
  /** Axis end in seconds; default 900 (game) or 100 (round). */
  end?: number
  title?: string
  onPick?: (label: string) => void
}) {
  const a = AXES[axis]
  const END = end ?? a.end
  const px = (s: number) => 15 + (Math.min(s, END) * (W - 30)) / END
  // with a custom end the ticks are quarters of it
  const ticks = end ? [0, 1, 2, 3, 4].map((i) => (END * i) / 4) : a.ticks
  const tickText = (s: number) => (axis === 'round' ? `${Math.round(s)} s` : a.tick(s))
  return (
    <figure>
      <svg viewBox={`0 0 ${W} 60`} width="100%" role="group" aria-label={title ?? a.title}>
        <line x1={15} x2={W - 15} y1={25} y2={25} stroke="var(--chart-2)" />
        {ticks.map((s) => (
          <g key={s}>
            <line x1={px(s)} x2={px(s)} y1={20} y2={30} stroke="var(--chart-2)" />
            <text x={px(s)} y={46} textAnchor="middle" fontSize={9} fill="var(--faint)">
              {tickText(s)}
            </text>
          </g>
        ))}
        {marks.map((m) => {
          const text = `${m.label}: ${clock(m.seconds)}, ${xOfN(m.sample, unit)}`
          return (
            <g key={m.label}>
              {m.icon && (
                <foreignObject x={px(m.seconds) - 8} y={0} width={16} height={16}>
                  {m.icon}
                </foreignObject>
              )}
              <circle
                tabIndex={0}
                role={onPick ? 'button' : 'img'}
                aria-label={text}
                onClick={onPick && (() => onPick(m.label))}
                onKeyDown={
                  onPick &&
                  ((e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onPick(m.label)
                    }
                  })
                }
                cx={px(m.seconds)}
                cy={25}
                r={5}
                fill="var(--chart-1)"
                opacity={isSmall(m.sample) ? 0.4 : 1}
              >
                <title>{text}</title>
              </circle>
            </g>
          )
        })}
      </svg>
      <figcaption>
        <ul className="grid gap-0.5 text-sm">
          {[...marks]
            .sort((a, b) => a.seconds - b.seconds)
            .map((m) => (
              <li key={m.label} className={cn(isSmall(m.sample) && 'text-faint')}>
                {m.label} <span className="num">{clock(m.seconds)}</span>{' '}
                <span className="xn">{xOfN(m.sample, unit)}</span>
              </li>
            ))}
        </ul>
      </figcaption>
    </figure>
  )
}
