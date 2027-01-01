import { Lock } from 'lucide-react'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { TeamBadge } from '@/components/teams/team-badge'
import type { Series } from '@/hooks/data/use-series'
import { tipOn } from '@/lib/app/tips/tips'
import { poolColumns } from '@/lib/draft/series'
import type { TipCard } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import type { Sides } from './series-setup'
import { tagOf } from './sides'

const tabTip = (c: ReturnType<typeof poolColumns>[number], total: number): TipCard => ({
  title: `Game ${c.n}`,
  sub: c.ready ? undefined : `Opens after game ${c.n - 1}`,
  count: c.ready ? `${c.open}/${total} champions open` : undefined,
  strips: c.going.length
    ? [
        {
          name: `Locked ${c.going.length}`,
          icons: c.going.map((name) => ({
            name,
            icon: <ChampionIcon name={name} size={24} bare />,
          })),
        },
      ]
    : undefined,
})

const SLOT = 'size-6 min-[90rem]:size-8'

type GameTabsProps = { s: Series; total: number; sides: Sides }

export function GameTabs({ s, total, sides }: GameTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Games of the series"
      className="grid max-w-96 grid-cols-[repeat(auto-fill,minmax(calc(6.5rem*var(--fs,1)),1fr))] gap-1"
    >
      {poolColumns(s.games, s.bestOf, total).map((c) => {
        const winner = c.done ? c.g?.winner : undefined
        const shown = s.shown === c.n - 1
        return (
          <button
            key={c.n}
            type="button"
            role="tab"
            aria-selected={shown}
            disabled={!c.reached}
            onClick={() => s.view(c.n - 1)}
            {...tipOn(tabTip(c, total))}
            className={cn(
              'flex min-h-11 items-center gap-1.5 rounded-md border px-1.5 text-left text-label',
              shown ? 'border-brand bg-accent-tint' : 'border-border bg-card',
              c.reached ? 'hover:border-brand hover:bg-accent-tint' : 'text-faint',
              s.bestOf === 5 && c.n === 3 && 'col-start-1',
            )}
          >
            {winner ? (
              <TeamBadge slug={winner} tag={tagOf(sides, winner)} className={SLOT} />
            ) : (
              <span
                aria-hidden
                className={cn(
                  SLOT,
                  'grid shrink-0 place-items-center rounded-full border border-border font-heading font-bold',
                  c.reached && 'border-brand',
                )}
              >
                {c.ready ? c.n : <Lock className="size-3" />}
              </span>
            )}
            <span className="min-w-0 *:block *:truncate">
              <span className="font-semibold">Game {c.n}</span>
              <span className="text-mark text-muted-foreground">
                {winner
                  ? `${tagOf(sides, winner)} won`
                  : c.ready && total > 0
                    ? `${c.open} open`
                    : 'later'}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
