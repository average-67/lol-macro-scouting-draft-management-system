import type { Share } from '@/api/generated'
import { xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'

const DEFAULT_CAP = 100

export type WaffleProps = {
  share: Share
  unit?: string
  label: string
  /** Most squares drawn; above it each square stands for total / cap. */
  cap?: number
  /** Optional: a square is a button that calls this with its index. */
  onSquare?: (i: number) => void
}

/** One square per game; past `cap` squares are scaled and the caption keeps the true n. */
export function Waffle({ share, unit = 'games', label, cap = DEFAULT_CAP, onSquare }: WaffleProps) {
  const n = Math.min(share.total, cap)
  const scaled = share.total > cap
  const each = scaled ? share.total / n : 1
  const filled = scaled ? Math.round(share.count / each) : Math.min(share.count, n)
  const note = scaled ? ` (each square about ${Math.round(each * 10) / 10})` : ''
  return (
    <figure className={`grid gap-2 ${greyClass(share)}`}>
      <div
        role="img"
        aria-label={`${label}: ${xOfN(share, unit)}${note}`}
        className="flex max-w-xs flex-wrap gap-1"
      >
        {share.total === 0
          ? null
          : Array.from({ length: n }, (_, i) => {
              const cls = `size-3 rounded-sm ${i < filled ? 'bg-primary' : 'bg-track'}`
              return onSquare ? (
                <button
                  type="button"
                  key={i}
                  data-filled={i < filled || undefined}
                  aria-label={`Square ${i + 1} of ${n}`}
                  onClick={() => onSquare(i)}
                  className={`${cls} focus-visible:outline-2 focus-visible:outline-ring`}
                />
              ) : (
                <span key={i} data-filled={i < filled || undefined} className={cls} />
              )
            })}
      </div>
      <figcaption className="tabular-nums">
        {label}: {share.total === 0 ? 'none in this window' : `${xOfN(share, unit)}${note}`}
      </figcaption>
    </figure>
  )
}
