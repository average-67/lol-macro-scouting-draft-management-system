import { greyClass, isSmall, pct, type Share, xOfN } from './format'

export type RankedItem = {
  key: string
  label: string
  share: Share
  league?: Share
  tags?: string[]
}

export function RankedList({
  items,
  unit = 'games',
  label,
}: {
  items: RankedItem[]
  unit?: string
  label: string
}) {
  return (
    <ul aria-label={label} className="grid gap-2.5">
      {items.map((it) => (
        <li
          key={it.key}
          data-small={isSmall(it.share) || undefined}
          className={`grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-x-3 ${greyClass(it.share)}`}
        >
          <span className="min-w-0 break-words">{it.label}</span>
          <span className="relative h-2 rounded-full bg-track">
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
          <span className="text-right tabular-nums">
            {Math.round(pct(it.share))}% ({xOfN(it.share, unit)})
          </span>
          {it.league && (
            <span className="col-span-3 text-caption text-faint">
              League {Math.round(pct(it.league))}% ({xOfN(it.league, unit)})
            </span>
          )}
          {it.tags?.length ? (
            <span className="col-span-3 flex flex-wrap gap-1 text-caption text-muted-foreground">
              {it.tags.join(' · ')}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
