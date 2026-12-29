import { once } from '@/lib/query/query'
import { useChampions, useItems, usePlayers } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useSeriesFeed } from '@/lib/report/series-feed'
import { useMatchPage } from './use-match-page'
import { useScouting, useTab } from './use-teams'

/** The champion the page is about: the one picked on it, the one a picked player plays most, or on Draft the last one put on the board. */
export function useHeadPick() {
  const { slug = '', window, search } = useScouting()
  const { player, side, game: game_number } = search
  const roster = usePlayers(
    slug,
    { window, side, game_number },
    { query: { enabled: !!slug && !!player } },
  )
  const own = ok(roster.data)?.players.find((p) => p.name === player)?.champions[0]?.champion
  const tab = useTab()
  const { game: played } = useMatchPage()
  const last = useSeriesFeed((s) => s.kept?.games.at(-1)?.actions.findLast((a) => a.champion))
  const wanted =
    tab === 'match' ? played?.picks[0] : tab === 'draft' ? last?.champion : (search.pick ?? own)
  return ok(useChampions(once).data)?.find((c) => c.name === wanted)
}

/** The item picked on Items, with its Data Dragon number. */
export function useItemPick() {
  const { slug = '', search } = useScouting()
  const { item, window } = search
  const q = useItems(slug, { window }, { query: { enabled: !!slug && !!item } })
  return ok(q.data)
    ?.players.flatMap((p) => [...p.first_items, ...p.boots, ...p.first_two.flatMap((t) => t.items)])
    .find((i) => i.item === item)
}
