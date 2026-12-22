import { filters, history, type HistoryParams } from '@/api/generated'
import { type GameItem, gameItems, withMarkers } from '@/lib/text/game-items'
import { usePageSearch, useScouting, useTeamList } from './use-teams'

export function useHistoryGames(extra: HistoryParams = {}) {
  const { slug, window } = useScouting()
  const { vs } = usePageSearch()
  const { name } = useTeamList()
  const params = { window, opponent: vs, ...extra }
  const load = async (): Promise<GameItem[]> => {
    const r = await history(slug ?? '', params)
    if (r.status !== 200) throw new Error(`history ${r.status}`)
    const items = gameItems(r.data, name)
    const f = await filters(slug ?? '', { window: params.window }).catch(() => null)
    return f?.status === 200 ? withMarkers(items, f.data.markers) : items
  }
  return { key: JSON.stringify([slug, params]), load }
}
