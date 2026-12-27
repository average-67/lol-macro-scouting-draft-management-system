import type { ItemCount } from '@/api/generated'
import { greyClass } from '@/lib/stats/count'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { CDN } from './champion-icon'
import { Share } from './share'

/** `quiet`: the row around it already says the name. */
type ItemIconProps = { item: string; icon: number; size?: number; quiet?: boolean }

export function ItemIcon({ item, icon, size = 32, quiet }: ItemIconProps) {
  return (
    <img
      data-tip={quiet ? undefined : item}
      src={`${CDN}/img/item/${icon}.png`}
      alt={item}
      width={size}
      height={size}
      className="shrink-0 rounded-sm bg-secondary"
    />
  )
}

/** `what`: what the counts mean, the last line of each tooltip. */
type ItemRowProps = { label: string; items: ItemCount[]; what: string }

export function ItemRow({ label, items, what }: ItemRowProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-4 gap-y-3">
      {items.map((i) => (
        <li
          key={i.item}
          data-tip={tip(i.item, gamesLine(i.rate), what)}
          className={cn(
            'row-live -m-1 grid justify-items-center gap-1 rounded-sm p-1 text-caption',
            greyClass(i.rate),
          )}
        >
          <ItemIcon item={i.item} icon={i.icon} size={40} quiet />
          <Share share={i.rate} unit="games" compact />
        </li>
      ))}
    </ul>
  )
}
