import type { Series } from '@/hooks/use-series'
import { poolColumns } from '@/lib/draft/series'
import { tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

type GameTabsProps = { s: Series; total: number; name: (slug: string) => string }

/** The games of the series, each with the champions still open in it. */
export function GameTabs({ s, total, name }: GameTabsProps) {
  return (
    <div role="tablist" aria-label="Games of the series" className="flex flex-wrap gap-1.5">
      {poolColumns(s.games, s.bestOf, total).map((c) => (
        <button
          key={c.n}
          type="button"
          role="tab"
          aria-selected={s.shown === c.n - 1}
          disabled={!c.reached}
          onClick={() => s.view(c.n - 1)}
          data-tip={tip(
            `Game ${c.n}`,
            c.ready ? `${c.open} of ${total} champions open` : `Opens after game ${c.n - 1}`,
            c.going.length > 0 && `Locked: ${c.going.join(', ')}`,
          )}
          className={cn(
            'min-h-11 rounded-md border px-3 text-left leading-4 text-label',
            s.shown === c.n - 1 ? 'border-brand bg-accent-tint' : 'border-border',
            c.reached ? 'row-live' : 'border-dashed text-faint',
          )}
        >
          <span className="block font-semibold">Game {c.n}</span>
          <span className="block text-caption text-muted-foreground">
            {c.done && c.g?.winner
              ? `${name(c.g.winner)} won`
              : c.ready && total > 0
                ? `${c.open} open`
                : 'later'}
          </span>
        </button>
      ))}
    </div>
  )
}
