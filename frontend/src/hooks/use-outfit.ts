import { DEFAULT, type Outfit } from '@/lib/app/hats'
import { forChampion, forItem } from '@/lib/game/outfit'
import { useHeadPick, useItemPick } from './use-head-pick'
import { useNotice } from './use-notice'

/** The snowman comes as the champion or item last hovered, else as the picked one, else in one look for the whole visit. */
export function useOutfit(): Outfit {
  const picked = useHeadPick()
  const item = useItemPick()
  const seen = useNotice((s) => s.wear)
  if (seen) return seen
  if (picked) return forChampion(picked.icon, picked.name)
  return item ? forItem(item.item) : DEFAULT
}
