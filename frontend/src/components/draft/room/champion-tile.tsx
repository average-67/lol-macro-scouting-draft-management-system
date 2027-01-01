import type { ComponentProps } from 'react'
import { DDRAGON } from '@/components/shared/pictures/champion-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

const TILE = 'grid w-full justify-items-center gap-1 rounded-md py-1 text-center'
const FACE =
  'relative block aspect-square w-full max-w-16 overflow-hidden rounded-md bg-black ring-1 ring-white/15 xl:[@media(height<50rem)]:max-w-12'
const NOTE = 'text-label leading-4 font-semibold tabular-nums'

type ChampionTileProps = ComponentProps<'button'> & {
  name: string
  icon?: string
  chosen: boolean
  gone?: string
  note?: string
  tip?: TipData
}

const tileTip = (name: string, gone?: string): TipData =>
  gone ? { title: name, sub: gone } : { title: name, quiet: true }

export function ChampionTile(props: ChampionTileProps) {
  const { name, icon, chosen, gone, note, tip, ...button } = props
  return (
    <button
      type="button"
      aria-label={note ? undefined : gone ? `${name}, ${gone.toLowerCase()}` : name}
      aria-pressed={chosen}
      disabled={!!gone}
      {...tipOn(tip ?? tileTip(name, gone))}
      {...button}
      className={cn('group focus-visible:outline-2 focus-visible:outline-ring', TILE)}
    >
      <span
        className={cn(
          FACE,
          'transition-shadow',
          !gone && 'group-hover:ring-2 group-hover:ring-foreground/70',
          chosen && '!ring-3 !ring-brand',
        )}
      >
        {icon && (
          <img
            src={`${DDRAGON}/${icon}.png`}
            alt=""
            loading="lazy"
            className={cn('size-full', gone && 'opacity-35 grayscale')}
          />
        )}
        {gone?.startsWith('Banned') && <span aria-hidden className="ban-line absolute inset-0" />}
      </span>
      <span
        className={cn(
          'w-full text-mark',
          note && 'truncate',
          chosen ? 'text-foreground' : 'text-muted-foreground',
          gone && 'line-through',
        )}
      >
        {name}
      </span>
      {note && <span className={NOTE}>{note}</span>}
    </button>
  )
}

export const EmptyTile = ({ loading }: { loading: boolean }) => (
  <div className={cn(TILE, !loading && 'invisible')}>
    <span className={FACE}>
      {loading && <Skeleton className="late-in size-full rounded-none" />}
    </span>
    <span className="text-mark">&nbsp;</span>
    <span className={NOTE}>&nbsp;</span>
  </div>
)
