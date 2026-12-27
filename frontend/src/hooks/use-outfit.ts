import { type Outfit, seasonal } from '@/lib/app/hats'
import { forChampion, forItem, forPage } from '@/lib/game/outfit'
import { useHeadPick, useItemPick } from './use-head-pick'
import { useTab } from './use-teams'

/** The snowman comes as the picked champion, with the picked item, else in something for the page. */
export function useOutfit(): Outfit {
  const picked = useHeadPick()
  const item = useItemPick()
  const page = useTab()
  if (picked) return forChampion(picked.icon, picked.name)
  if (item) return forItem(item.item)
  return seasonal(forPage(page))
}
