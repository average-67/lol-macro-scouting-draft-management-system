import type { ItemCount } from '@/api/generated'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { useLinks } from '@/hooks/use-links'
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

type PickItemProps = ItemIconProps & { unbuilt?: boolean }

/** An item one picks: the page then marks every place it is built. Again clears it. */
export function PickItem({ item, icon, size, unbuilt }: PickItemProps) {
  const { pick, toggle } = usePick('item')
  const on = pick === item
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={item}
      onClick={() => toggle(item)}
      className={cn(
        'press inline-grid cursor-pointer place-items-center rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring max-md:min-h-11',
        pick && !on && !unbuilt && 'opacity-35',
      )}
    >
      <ItemIcon item={item} icon={icon} size={size} quiet />
    </button>
  )
}

/** `what`: what the counts mean, the last line of each tooltip. */
type ItemRowProps = {
  label: string
  items: ItemCount[]
  what: string
  pickable?: boolean
  unbuilt?: boolean
}

export function ItemRow({ label, items, what, pickable, unbuilt }: ItemRowProps) {
  const links = useLinks()
  return (
    <IconShares
      label={label}
      items={items.map((i) => ({
        key: i.item,
        icon: pickable ? (
          <PickItem item={i.item} icon={i.icon} size={ICON_SIZE} unbuilt={unbuilt} />
        ) : (
          <ItemIcon item={i.item} icon={i.icon} size={ICON_SIZE} quiet />
        ),
        share: i.rate,
        link: pickable ? undefined : links.item(i.item),
        tip: tip(i.item, gamesLine(i.rate), what),
      }))}
    />
  )
}
