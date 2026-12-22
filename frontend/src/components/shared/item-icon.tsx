import type { ItemCount } from '@/api/generated'
import { greyClass } from '@/lib/stats/count'
import { cn } from '@/lib/utils'
import { CDN } from './champion-icon'
import { Tip } from './hint'
import { Share } from './share'

type ItemIconProps = { item: string; icon: number; size?: number }

export function ItemIcon({ item, icon, size = 32 }: ItemIconProps) {
  return (
    <Tip tip={item}>
      <img
        src={`${CDN}/img/item/${icon}.png`}
        alt={item}
        width={size}
        height={size}
        className="shrink-0 rounded-sm bg-secondary"
      />
    </Tip>
  )
}

type ItemRowProps = { label: string; items: ItemCount[] }

export function ItemRow({ label, items }: ItemRowProps) {
  return (
    <ul aria-label={label} className="flex flex-wrap gap-x-4 gap-y-3">
      {items.map((i) => (
        <li
          key={i.item}
          className={cn('grid justify-items-center gap-1 text-caption', greyClass(i.rate))}
        >
          <ItemIcon item={i.item} icon={i.icon} size={40} />
          <Share share={i.rate} unit="games" compact />
        </li>
      ))}
    </ul>
  )
}
