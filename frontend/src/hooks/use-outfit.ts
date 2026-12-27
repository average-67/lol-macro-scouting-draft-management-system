import { DEFAULT, type Outfit } from '@/lib/app/hats'
import { forChampion, forItem } from '@/lib/game/outfit'
import { useHeadPick, useItemPick } from './use-head-pick'

/** The snowman comes as the picked champion or with the picked item, else in one look for the whole visit. */
export function useOutfit(): Outfit {
  const picked = useHeadPick()
  const item = useItemPick()
  if (picked) return forChampion(picked.icon, picked.name)
  return item ? forItem(item.item) : DEFAULT
}
