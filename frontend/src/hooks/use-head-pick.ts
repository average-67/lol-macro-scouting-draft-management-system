import { useMatch, useSearch } from '@tanstack/react-router'
import { useChampions } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useSeriesFeed } from '@/lib/report/series-feed'

/** What the banner is about: the champion picked on the page, or on Draft the last one put on the board. */
export function useHeadPick(_shown?: string) {
  const { pick } = useSearch({ strict: false }) as { pick?: string }
  const path: string = useMatch({ strict: false }).fullPath
  const last = useSeriesFeed((s) => s.kept?.games.at(-1)?.actions.findLast((a) => a.champion))
  const wanted = path.endsWith('/draft') ? last?.champion : pick
  const champions = ok(useChampions({ query: { staleTime: Infinity } }).data)
  return champions?.find((c) => c.name === wanted)?.icon
}
