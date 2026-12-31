import { once } from '@/lib/query/query'
import { useChampions, usePlayers } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useSeriesFeed } from '@/lib/report/series-feed'
import { useMatchPage } from './use-match-page'
import { useScouting, useTab } from '@/hooks/data/use-teams'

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
