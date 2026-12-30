import type { ComponentProps, ReactNode } from 'react'
import { ChampionIcon, DDRAGON } from '@/components/shared/champion-icon'
import { tipOn } from '@/lib/app/tips'
import type { TipData } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

type ChampionTileProps = ComponentProps<'button'> & {
  name: string
  icon?: string
  chosen: boolean
  /** why it cannot be taken */
  gone?: string
  note?: ReactNode
  tip?: TipData
}

const tileTip = (name: string, gone?: string): TipData =>
  gone
    ? {
        title: name,
        sub: gone,
        picture: (
          <ChampionIcon
            name={name}
            size={36}
            banned={gone.startsWith('Banned')}
            quiet={!gone.startsWith('Banned')}
            bare
          />
        ),
      }
    : { title: name, quiet: true }

/** A champion to choose: the picture with its name under it, everywhere in the room the same. */
export function ChampionTile(props: ChampionTileProps) {
  const { name, icon, chosen, gone, note, tip, ...button } = props
  return (
    <button
      type="button"
      aria-label={note ? undefined : gone ? `${name}, ${gone.toLowerCase()}` : name}
      aria-pressed={chosen}
      disabled={!!gone}
      {...tipOn<HTMLButtonElement>(tip ?? tileTip(name, gone))}
      {...button}
      className="group grid w-full justify-items-center gap-1 rounded-md py-1 text-center focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span
        className={cn(
          'relative block aspect-square w-full max-w-16 overflow-hidden rounded-md bg-black ring-1 ring-white/15 transition-shadow',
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
          chosen ? 'font-semibold text-foreground' : 'text-muted-foreground',
          gone && 'line-through',
        )}
      >
        {name}
      </span>
      {note}
    </button>
  )
}
