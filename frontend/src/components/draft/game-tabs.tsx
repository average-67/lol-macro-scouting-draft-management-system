import type { Series } from '@/hooks/use-series'
import { tipOn } from '@/lib/app/tips'
import { poolColumns } from '@/lib/draft/series'
import type { TipCard } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { championStrip } from './champion-strip'

function tabTip(c: ReturnType<typeof poolColumns>[number], total: number): TipCard {
  return {
    title: `Game ${c.n}`,
    sub: c.ready ? undefined : `Opens after game ${c.n - 1}`,
    count: c.ready ? `${c.open}/${total} champions open` : undefined,
    strips: c.going.length > 0 ? [championStrip('Locked', c.going, true)] : undefined,
  }
}

type GameTabsProps = {
  s: Series
  total: number
  name: (slug: string) => string
}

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
          {...tipOn<HTMLButtonElement>(tabTip(c, total))}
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
