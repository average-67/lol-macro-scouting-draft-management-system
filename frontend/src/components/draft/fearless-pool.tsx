import { useChampions } from '@/api/generated'
import { type Game, poolColumns } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { ChampionIcon } from '../shared/champion-icon'

export function FearlessPool({
  games,
  bestOf,
  view,
  onView,
  name,
}: {
  games: Game[]
  bestOf: number
  view: number
  onView: (i: number) => void
  name: (s: string) => string
}) {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const total = champs.data?.status === 200 ? champs.data.data.length : 0
  const cols = poolColumns(games, bestOf, total)
  return (
    <div
      data-attn="fearless-pool"
      role="tablist"
      aria-label="Games of the series and their Fearless pool"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(112px, 1fr))` }}
    >
      {cols.map((c) => (
        <button
          key={c.n}
          type="button"
          role="tab"
          data-border="full"
          aria-selected={view === c.n - 1}
          disabled={!c.reached}
          onClick={() => onView(c.n - 1)}
          className={cn(
            'min-w-0 rounded-lg border p-2.5 text-left',
            view === c.n - 1 ? 'border-brand' : 'border-border',
            'bg-card',
            c.reached ? 'row-live' : 'border-dashed',
          )}
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">Game {c.n}</span>
            <span className="truncate text-caption text-faint">
              {c.done && c.g?.winner
                ? `${name(c.g.winner)} won`
                : c.reached
                  ? 'live'
                  : 'not reached'}
            </span>
          </span>
          <span className="mt-1 flex items-baseline gap-1.5">
            <span className="text-kpi leading-none font-semibold tabular-nums">
              {c.ready && total ? c.open : '–'}
            </span>
            <span className="xn">
              {c.ready ? (total ? `of ${total} open` : null) : 'opens after game ' + (c.n - 1)}
            </span>
          </span>
          <span className="relative mt-1.5 block h-1.5 rounded-[2px] bg-track">
            {c.ready && (
              <span
                className="absolute inset-y-0 left-0 bg-chart-1"
                style={{ width: total ? `${(100 * c.open) / total}%` : 0 }}
              />
            )}
          </span>
          <span
            className="mt-1.5 flex min-h-[18px] flex-wrap gap-0.5 overflow-hidden"
            title={c.going.length ? `Locked going in: ${c.going.join(', ')}` : undefined}
          >
            {c.going.slice(0, 12).map((p) => (
              <ChampionIcon key={p} name={p} size={18} quiet />
            ))}
            {c.going.length > 12 && <span className="xn">+{c.going.length - 12}</span>}
            {c.reached && c.going.length === 0 && (
              <span className="text-caption text-faint">Nothing locked yet</span>
            )}
          </span>
        </button>
      ))}
    </div>
  )
}
