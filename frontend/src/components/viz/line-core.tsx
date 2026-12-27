import type { Share } from '@/api/generated'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'

export type LinePoint = { label: string; value: number; sample?: Share }
export type LineSeries = { name: string; points: LinePoint[]; kind: 'team' | 'base' }

const W = 320
const H = 140
const PAD = { l: 36, r: 30, t: 18, b: 24 }

/** Plain SVG line over labelled steps. Axis fits the data (a line need not start at zero); zero is drawn when in range. */
export function LineCore({
  series,
  title,
  unit,
  sampleUnit = 'games',
}: {
  series: LineSeries[]
  title: string
  unit: string
  sampleUnit?: string
}) {
  const all = series.flatMap((s) => s.points.map((p) => p.value))
  if (!all.length) return null
  const pad = (Math.max(...all) - Math.min(...all)) * 0.15 || 1
  const lo = Math.min(...all) - pad
  const hi = Math.max(...all) + pad
  const labels = series[0].points.map((p) => p.label)
  const px = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(labels.length - 1, 1)
  const py = (v: number) => PAD.t + ((hi - v) * (H - PAD.t - PAD.b)) / (hi - lo)
  const team = series.find((s) => s.kind === 'team')
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="group" aria-label={title}>
        {lo < 0 && hi > 0 && (
          <line x1={PAD.l} x2={W - PAD.r} y1={py(0)} y2={py(0)} stroke="var(--chart-2)" />
        )}
        {series.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            strokeWidth={2}
            stroke={s.kind === 'team' ? 'var(--chart-1)' : 'var(--chart-2)'}
            strokeDasharray={s.kind === 'base' ? '4 3' : undefined}
            points={s.points.map((p, i) => `${px(i)},${py(p.value)}`).join(' ')}
          />
        ))}
        {series.map((s) =>
          s.points.map((p, i) => {
            const small = p.sample ? isSmall(p.sample) : false
            const text = `${s.name}, ${p.label}: ${p.value}${unit}${p.sample ? `, ${xOfN(p.sample, sampleUnit)}` : ''}`
            const base = s.kind === 'team' && series.find((x) => x.kind === 'base')?.points[i]
            return (
              <circle
                key={`${s.name}-${i}`}
                data-tip={tip(
                  `${s.name}, ${p.label}: ${p.value}${unit}`,
                  p.sample && xOfN(p.sample, sampleUnit),
                  base && `League ${base.value}${unit}`,
                )}
                tabIndex={0}
                role="img"
                aria-label={text}
                cx={px(i)}
                cy={py(p.value)}
                r={4}
                fill={s.kind === 'team' ? 'var(--chart-1)' : 'var(--chart-2)'}
                opacity={small ? 0.4 : 1}
                stroke="transparent"
                strokeWidth={12}
              />
            )
          }),
        )}
        {team?.points.map((p, i) => (
          <text
            key={i}
            x={px(i)}
            y={py(p.value) - 8}
            textAnchor="middle"
            fontSize={10}
            fill="currentColor"
          >
            {p.value}
            {unit}
          </text>
        ))}
        {labels.map((l, i) => (
          <text key={l} x={px(i)} y={H - 6} textAnchor="middle" fontSize={9} fill="var(--faint)">
            {l}
          </text>
        ))}
      </svg>
      <figcaption className="xn flex flex-wrap gap-x-3">
        {team?.points.map(
          (p) =>
            p.sample && (
              <span key={p.label} className={isSmall(p.sample) ? 'text-faint' : undefined}>
                {p.label}: {xOfN(p.sample, sampleUnit)}
              </span>
            ),
        )}
      </figcaption>
    </figure>
  )
}
