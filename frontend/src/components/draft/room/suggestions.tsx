import type { ChampionEntry, StepOptions } from '@/api/generated'
import { Holds } from '@/components/shared/cards/holds'
import { whyTip } from '@/components/shared/cards/why-text'
import type { Side } from '@/lib/draft/series'
import { FIVE, suggested } from '@/lib/draft/suggested'
import { percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { ChampionTile, EmptyTile } from './champion-tile'
import { PANEL } from './sides'

type SuggestionsProps = {
  o?: StepOptions | null
  champions: ChampionEntry[]
  kind: 'ban' | 'pick'
  ours: boolean
  side: Side
  chosen?: string
  onChoose: (champion: string) => void
  onLock: (champion: string) => void
}

export function Suggestions(props: SuggestionsProps) {
  const { o, champions, kind, ours, side, chosen, onChoose, onLock } = props
  const list = o ? suggested(o) : []
  return (
    <div
      className={cn(
        'grid items-center gap-x-4 gap-y-1 rounded-lg border px-3 py-2 short:py-1 @min-[40rem]:grid-cols-[7.5rem_minmax(0,1fr)]',
        PANEL[side],
      )}
    >
      <div className="flex items-baseline justify-between gap-2 @min-[40rem]:block">
        <h3 className="text-section font-semibold">
          {ours ? `Best ${kind}s` : `What they may ${kind}`}
        </h3>
        <p className="text-caption text-muted-foreground @max-[40rem]:hidden">
          {kind === 'pick' ? 'Picked' : 'Banned'} in how many games
        </p>
        <Holds kind={kind === 'pick' ? 'pick_in_list' : 'ban_in_list'} />
      </div>
      <ul className="grid grid-cols-3 gap-2 @min-[22rem]:grid-cols-5">
        {list.map((x, i) => (
          <li key={`${x.champion}${x.role}`}>
            <ChampionTile
              name={x.champion}
              icon={champions.find((c) => c.name === x.champion)?.icon}
              chosen={x.champion === chosen}
              data-rec={i === 0 ? 'top' : ''}
              tip={whyTip(x)}
              onClick={() => (x.champion === chosen ? onLock : onChoose)(x.champion)}
              note={percentText(x.rate)}
            />
          </li>
        ))}
        {Array.from({ length: FIVE - list.length }, (_, i) => (
          <li key={i} aria-hidden>
            <EmptyTile loading={!o} />
          </li>
        ))}
      </ul>
    </div>
  )
}
