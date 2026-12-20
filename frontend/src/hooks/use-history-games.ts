import { filters, history, type HistoryParams } from '@/api/generated'
import { type GameItem, gameItems, withMarkers } from '@/lib/text/game-items'
import { usePageSearch, useScouting, useTeamList } from './use-teams'

/** A loader for `GamesLink`: the team's /history games with the page's window and opponent; `extra` overrides or adds a param (a champion, a patch, a window). */
export function useHistoryGames(extra: HistoryParams = {}) {
  const { slug, window } = useScouting()
  const { vs } = usePageSearch()
  const { name } = useTeamList()
  return async (): Promise<GameItem[]> => {
    const r = await history(slug ?? '', { window, opponent: vs, ...extra })
    if (r.status !== 200) throw new Error(`history ${r.status}`)
    const items = gameItems(r.data, name)
    const f = await filters(slug ?? '', { window: extra.window ?? window }).catch(() => null)
    return f?.status === 200 ? withMarkers(items, f.data.markers) : items
  }
}
