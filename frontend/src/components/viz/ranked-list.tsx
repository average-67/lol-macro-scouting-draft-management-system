import type { ReactNode } from 'react'
import type { Share } from '@/api/generated'
import { greyClass } from '@/lib/stats/count'
import { shareText } from '@/lib/stats/shapes'
import { isSmall, pct } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'

export type RankedItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  share: Share
  league?: Share
  tags?: string[]
}

export function RankedList({
  items,
  unit = 'games',
  label,
  hl,
  onPick,
}: {
  items: RankedItem[]
  unit?: string
  label: string
  /** Key of the row to mark as picked. */
  hl?: string
  /** Rows become buttons that call this with their key. */
  onPick?: (key: string) => void
}) {
  return (
    <ul aria-label={label} className="grid gap-2.5">
      {items.map((it) => (
        <li
          key={it.key}
          data-tip={tip(
            typeof it.label === 'string' ? it.label : it.key,
            gamesLine(it.share, unit),
            againstLine(it.share, it.league, undefined, unit),
            it.tags?.join('\n'),
          )}
          data-small={isSmall(it.share) || undefined}
          className={`row-live -mx-1.5 grid rounded-sm px-1.5 py-0.5 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,9rem)_1fr_auto] ${greyClass(it.share)} ${hl === it.key ? 'bg-accent-tint' : ''}`}
        >
          {onPick ? (
            <button
              type="button"
              aria-pressed={hl === it.key}
              onClick={() => onPick(it.key)}
              className="flex min-w-0 items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring"
            >
              {it.icon}
              <span className="min-w-0 break-words">{it.label}</span>
            </button>
          ) : !it.icon ? (
            <span className="min-w-0 break-words">{it.label}</span>
          ) : (
            <span className="flex min-w-0 items-center gap-2">
              {it.icon}
              <span className="min-w-0 break-words">{it.label}</span>
            </span>
          )}
          <span className="relative h-2 rounded-full bg-track max-sm:order-1 max-sm:col-span-full">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-primary"
              style={{ width: `${pct(it.share)}%` }}
            />
            {it.league && it.league.total > 0 && (
              <span
                aria-hidden
                className="absolute -inset-y-1 w-0.5 bg-foreground"
                style={{ left: `${pct(it.league)}%` }}
              />
            )}
          </span>
          <span className="text-right tabular-nums">{shareText(it.share, unit)}</span>
          {it.league && (
            <span className="order-2 col-span-full sm:order-none text-caption text-faint">
              League {shareText(it.league, unit)}
            </span>
          )}
          {it.tags?.length ? (
            <span className="order-2 col-span-full sm:order-none flex flex-wrap gap-1 text-caption text-muted-foreground">
              {it.tags.join(' · ')}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
