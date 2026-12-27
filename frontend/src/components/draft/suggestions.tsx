import type { Option, StepOptions } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { ShareStack } from '@/components/shared/share'
import { whyTip } from '@/components/shared/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { ROLES } from '@/lib/draft/series'
import { cn } from '@/lib/utils'

const TILES = 5

/** The best of each open role first, then the next best. */
function tiles(o: StepOptions): Option[] {
  const best = (o.role_order ?? []).flatMap((r) => o.options.find((x) => x.role === r) ?? [])
  const top = o.kind === 'pick' ? best.slice(0, TILES) : []
  return [...top, ...o.options.filter((x) => !top.includes(x))].slice(0, TILES)
}

type SuggestionsProps = {
  o?: StepOptions | null
  kind: 'ban' | 'pick'
  ours: boolean
  chosen?: string
  onChoose: (champion: string) => void
  onLock: (champion: string) => void
}

/** Five names for this step: ours to take, or theirs to expect. The reasons are on hover. */
export function Suggestions({ o, kind, ours, chosen, onChoose, onLock }: SuggestionsProps) {
  return (
    <div className="min-h-[134px]">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-label font-medium">
          {ours ? `Best ${kind}s` : `What they may ${kind}`}
        </h3>
        <Holds kind={kind === 'pick' ? 'pick_in_list' : 'ban_in_list'} />
      </div>
      {o ? (
        <ul className="mt-1.5 grid grid-cols-5 gap-1.5">
          {tiles(o).map((x, i) => (
            <li key={`${x.champion}${x.role}`}>
              <button
                type="button"
                data-rec={i === 0 ? 'top' : ''}
                data-tip={whyTip(x)}
                aria-pressed={x.champion === chosen}
                onClick={() => (x.champion === chosen ? onLock : onChoose)(x.champion)}
                className={cn(
                  'row-live grid w-full justify-items-center gap-0.5 rounded-md bg-raised px-1 py-2 text-center',
                  x.champion === chosen && 'bg-accent-tint ring-2 ring-brand',
                )}
              >
                <ChampionIcon name={x.champion} size={44} className="rounded-md" />
                <span className="mt-1 w-full truncate text-label font-medium">{x.champion}</span>
                {kind === 'pick' && x.role && (
                  <span className="text-caption text-muted-foreground">{ROLES[x.role]}</span>
                )}
                <ShareStack share={x.rate} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Skeleton className="late-in mt-1.5 h-[108px]" />
      )}
    </div>
  )
}
