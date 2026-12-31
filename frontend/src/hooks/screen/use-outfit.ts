import { DEFAULT, type Outfit } from '@/lib/app/winter/hats'
import { forChampion, forItem } from '@/lib/game/outfit'
import { useHeadPick, useItemPick } from '@/hooks/address/use-head-pick'

export function useOutfit(): Outfit {
  const picked = useHeadPick()
  const item = useItemPick()
  if (picked) return forChampion(picked.icon, picked.name)
  return item ? forItem(item.item) : DEFAULT
}
