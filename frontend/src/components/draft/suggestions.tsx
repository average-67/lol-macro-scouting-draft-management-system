import type { ChampionEntry, StepOptions } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { whyTip } from '@/components/shared/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { suggested } from '@/lib/draft/suggested'
import { percentText } from '@/lib/stats/shapes'
import { ChampionTile } from './champion-tile'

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
    <div className="grid min-h-[118px] items-center gap-x-4 gap-y-1 rounded-lg bg-white/5 px-3 py-2 @min-[40rem]:grid-cols-[7.5rem_minmax(0,1fr)]">
      <div className="flex items-baseline justify-between gap-2 @min-[40rem]:block">
        <h3 className="text-section font-semibold">
          {ours ? `Best ${kind}s` : `What they may ${kind}`}
        </h3>
        <p className="text-caption text-muted-foreground @max-[40rem]:hidden">
          {kind === 'pick' ? 'Picked' : 'Banned'} in how many games
        </p>
        <Holds kind={kind === 'pick' ? 'pick_in_list' : 'ban_in_list'} />
      </div>
      {o ? (
        <ul className="grid grid-cols-2 gap-2 @min-[16rem]:grid-cols-3 @md:grid-cols-5">
          {suggested(o).map((x, i) => (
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
                    {percentText(x.rate)}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      ) : (
        <Skeleton className="late-in h-[92px] @max-md:h-[196px]" />
      )}
    </div>
  )
}
