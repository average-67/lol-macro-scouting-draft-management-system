import type { ItemCount } from '@/api/generated'
import { tipOn } from '@/lib/app/tips'
import { isSmall, percentText, xOfN } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'
import { useLinks } from '@/hooks/use-links'
import { usePick } from '@/hooks/use-pick'
import { itemImage } from '@/lib/game/ddragon'
import { ICON_SIZE, IconShares } from './icon-shares'

/** `quiet`: the row around it already says the name. */
type ItemIconProps = { item: string; icon: number; size?: number; quiet?: boolean }

const itemPicture = (icon: number, size: number) => (
  <img src={itemImage(icon)} alt="" width={size} height={size} className="rounded-sm" />
)

export function ItemIcon({ item, icon, size = 32, quiet }: ItemIconProps) {
  const tip = { title: item, picture: itemPicture(icon, 20), quiet: true }
  return (
    <img
      {...tipOn<HTMLImageElement>(quiet ? undefined : tip)}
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
        'press go-picture tap aria-pressed:shadow-[0_0_0_1px_var(--card),0_0_0_2px_var(--brand)]',
        pick && !on && !unbuilt && 'opacity-35',
      )}
    >
      <ItemIcon item={item} icon={icon} size={size} quiet />
    </button>
  )
}

function itemShare({ item, icon, rate }: ItemCount, what: string): TipCard {
  const card = { title: item, sub: what, picture: itemPicture(icon, 36) }
  if (!rate.total) return { ...card, foot: ['None in this window'] }
  return { ...card, value: percentText(rate), count: xOfN(rate), few: isSmall(rate) }
}

/** `what`: what the counts mean, the sub of each tooltip. */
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
        tip: itemShare(i, what),
      }))}
    />
  )
}
