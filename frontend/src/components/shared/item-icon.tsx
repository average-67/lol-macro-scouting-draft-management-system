import type { ItemCount } from '@/api/generated'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { usePick } from '@/hooks/use-pick'
import { itemImage } from '@/lib/game/ddragon'
import { ICON_SIZE, IconShares } from './icon-shares'

/** `quiet`: the row around it already says the name. */
type ItemIconProps = { item: string; icon: number; size?: number; quiet?: boolean }

export function ItemIcon({ item, icon, size = 32, quiet }: ItemIconProps) {
  return (
    <img
      data-tip={quiet ? undefined : item}
      src={itemImage(icon)}
      alt={item}
      width={size}
      height={size}
      className="shrink-0 rounded-sm bg-secondary"
    />
  )
}

/** An item one picks: the page then marks every place it is built. Again clears it. */
export function PickItem({ item, icon, size }: ItemIconProps) {
  const { pick, toggle } = usePick('item')
  const on = pick === item
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={item}
      onClick={() => toggle(item)}
      className={cn(
        'cursor-pointer rounded-sm outline-offset-2 hover:outline-2 hover:outline-brand focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-opacity',
        on && 'outline-2 outline-brand',
        pick && !on && 'opacity-35',
      )}
    >
      <ItemIcon item={item} icon={icon} size={size} quiet />
    </button>
  )
}

/** `what`: what the counts mean, the last line of each tooltip. */
type ItemRowProps = { label: string; items: ItemCount[]; what: string; pickable?: boolean }

export function ItemRow({ label, items, what, pickable }: ItemRowProps) {
  return (
    <IconShares
      label={label}
      items={items.map((i) => ({
        key: i.item,
        icon: pickable ? (
          <PickItem item={i.item} icon={i.icon} size={ICON_SIZE} />
        ) : (
          <ItemIcon item={i.item} icon={i.icon} size={ICON_SIZE} quiet />
        ),
        share: i.rate,
        tip: tip(i.item, gamesLine(i.rate), what),
      }))}
    />
  )
}
