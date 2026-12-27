import type { ChampionEntry, Option, StepOptions } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { whyTip } from '@/components/shared/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { ChampionTile } from './champion-tile'

const TILES = 5

/** The best of each open role first, then the next best. */
function tiles(o: StepOptions): Option[] {
  const best = (o.role_order ?? []).flatMap((r) => o.options.find((x) => x.role === r) ?? [])
  const top = o.kind === 'pick' ? best.slice(0, TILES) : []
  return [...top, ...o.options.filter((x) => !top.includes(x))].slice(0, TILES)
}

type SuggestionsProps = {
  o?: StepOptions | null
  champions: ChampionEntry[]
  kind: 'ban' | 'pick'
  ours: boolean
  chosen?: string
  onChoose: (champion: string) => void
  onLock: (champion: string) => void
}

/** Five names for this step: ours to take, or theirs to expect. The reasons are on hover. */
export function Suggestions(props: SuggestionsProps) {
  const { o, champions, kind, ours, chosen, onChoose, onLock } = props
  return (
    <div className="grid min-h-[118px] items-center gap-x-4 gap-y-1 rounded-lg bg-white/5 px-3 py-2 @lg:grid-cols-[7.5rem_minmax(0,1fr)]">
      <div className="flex items-baseline justify-between gap-2 @lg:block">
        <h3 className="text-section font-semibold">
          {ours ? `Best ${kind}s` : `What they may ${kind}`}
        </h3>
        <p className="text-caption text-muted-foreground @max-lg:hidden">
          {kind === 'pick' ? 'Picked' : 'Banned'} in how many games
        </p>
        <Holds kind={kind === 'pick' ? 'pick_in_list' : 'ban_in_list'} />
      </div>
      {o ? (
        <ul className="grid grid-cols-5 gap-2">
          {tiles(o).map((x, i) => (
            <li key={`${x.champion}${x.role}`}>
              <ChampionTile
                name={x.champion}
                icon={champions.find((c) => c.name === x.champion)?.icon}
                chosen={x.champion === chosen}
                data-rec={i === 0 ? 'top' : ''}
                data-tip={whyTip(x)}
                onClick={() => (x.champion === chosen ? onLock : onChoose)(x.champion)}
                note={
                  <span className="text-caption leading-4 text-muted-foreground tabular-nums">
                    {x.rate.count} of {x.rate.total}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <Skeleton className="late-in h-[92px]" />
      )}
    </div>
  )
}
