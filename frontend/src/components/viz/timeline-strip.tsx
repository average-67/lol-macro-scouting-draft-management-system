import { clock, isSmall, xOfN, type Share } from './format-b'
import { cn } from '@/lib/utils'

export type TimelineMark = { label: string; seconds: number; sample: Share }

const W = 340
const END = 900
const px = (s: number) => 15 + (Math.min(s, END) * (W - 30)) / END

/** Marks on a 0 to 15 minute axis: when the team usually does it, from how many games. */
export function TimelineStrip({
  marks,
  unit = 'games',
  title = 'Timeline, 0 to 15 minutes',
}: {
  marks: TimelineMark[]
  unit?: string
  title?: string
}) {
  return (
    <figure>
      <svg viewBox={`0 0 ${W} 60`} width="100%" role="group" aria-label={title}>
        <line x1={15} x2={W - 15} y1={25} y2={25} stroke="var(--chart-3)" />
        {[0, 300, 600, 900].map((s) => (
          <g key={s}>
            <line x1={px(s)} x2={px(s)} y1={20} y2={30} stroke="var(--chart-3)" />
            <text x={px(s)} y={46} textAnchor="middle" fontSize={9} fill="var(--faint)">
              {s / 60} min
            </text>
          </g>
        ))}
        {marks.map((m) => {
          const text = `${m.label}: ${clock(m.seconds)}, ${xOfN(m.sample, unit)}`
          return (
            <circle
              key={m.label}
              tabIndex={0}
              role="img"
              aria-label={text}
              cx={px(m.seconds)}
              cy={25}
              r={5}
              fill="var(--chart-1)"
              opacity={isSmall(m.sample.total) ? 0.4 : 1}
            >
              <title>{text}</title>
            </circle>
          )
        })}
      </svg>
      <figcaption>
        <ul className="grid gap-0.5 text-sm">
          {[...marks]
            .sort((a, b) => a.seconds - b.seconds)
            .map((m) => (
              <li key={m.label} className={cn(isSmall(m.sample.total) && 'text-faint')}>
                {m.label} <span className="num">{clock(m.seconds)}</span>{' '}
                <span className="xn">{xOfN(m.sample, unit)}</span>
              </li>
            ))}
        </ul>
      </figcaption>
    </figure>
  )
}
