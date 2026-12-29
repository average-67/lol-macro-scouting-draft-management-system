import type { Share } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { isSmall, live, percentOf } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

type HeatCellProps = {
  share?: Share
  top: number
  tip: string
  empty?: boolean
  percentOnly?: boolean
}

const TILE = 'grid h-10 min-w-16 place-content-center rounded-xs px-1'

export function HeatCell({ share, top, tip, empty, percentOnly }: HeatCellProps) {
  if (!share || !live(share))
    return (
      <td>
        <span className={cn(TILE, 'bg-track text-muted-foreground')}>{empty ? '' : '—'}</span>
      </td>
    )
  const small = isSmall(share)
  const pct = percentOf(share)
  return (
    <td>
      <Tip tip={tip}>
        <span
          tabIndex={0}
          className={cn(
            TILE,
            'whitespace-nowrap tabular-nums focus-visible:outline-2 focus-visible:outline-ring',
            small && 'bg-track text-muted-foreground',
          )}
          style={
            small
              ? undefined
              : {
                  background: `color-mix(in oklab, var(--tone, var(--brand)) ${Math.round((50 * pct) / Math.max(top, 1))}%, var(--track))`,
                }
          }
        >
          {!small && (
            <span className="block font-medium">{pct === 0 && share.count > 0 ? '<1' : pct}%</span>
          )}
          {(small || !percentOnly) && (
            <span className="block text-caption">
              {share.count}/{share.total}
            </span>
          )}
        </span>
      </Tip>
    </td>
  )
}
