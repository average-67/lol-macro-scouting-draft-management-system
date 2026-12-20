import { greyClass, type Share, xOfN } from './format'

// shortcut: one square per game, capped at 100 squares; scale up if totals grow.
const MAX_SQUARES = 100

export function Waffle({
  share,
  unit = 'games',
  label,
}: {
  share: Share
  unit?: string
  label: string
}) {
  const n = Math.min(share.total, MAX_SQUARES)
  const filled = Math.min(share.count, n)
  return (
    <figure className={`grid gap-2 ${greyClass(share)}`}>
      <div
        role="img"
        aria-label={`${label}: ${xOfN(share, unit)}`}
        className="flex max-w-xs flex-wrap gap-1"
      >
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            data-filled={i < filled || undefined}
            className={`size-3 rounded-sm ${i < filled ? 'bg-primary' : 'bg-track'}`}
          />
        ))}
      </div>
      <figcaption className="tabular-nums">
        {label}: {xOfN(share, unit)}
      </figcaption>
    </figure>
  )
}
