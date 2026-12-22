import { createContext, useContext } from 'react'
import { filterValues, history, type HistoryParams } from '@/api/generated'
import { type GameItem, gameItems, withMarkers } from '@/lib/text/game-items'
import { usePageSearch, useScouting, useTeamList } from './use-teams'

/** Set around a block about another team than the page's: its counts open that team's games. */
export const GamesOf = createContext<{ team: string; window: string } | undefined>(undefined)

/** The games a number on the page counts: the page's window, side and game, then the caller's own cut. */
export function useHistoryGames(extra: HistoryParams = {}) {
  const page = useScouting()
  const { side, game } = usePageSearch()
  const { name } = useTeamList()
  const of = useContext(GamesOf)
  const slug = of?.team ?? page.slug
  const params = of
    ? { window: of.window, ...extra }
    : { window: page.window, side, game_number: game, ...extra }
  const load = async (): Promise<GameItem[]> => {
    const r = await history(slug ?? '', params)
    if (r.status !== 200) throw new Error(`history ${r.status}`)
    const items = gameItems(r.data, name)
    const f = await filterValues(slug ?? '', { window: params.window }).catch(() => null)
    return f?.status === 200 ? withMarkers(items, f.data.markers) : items
  }
  return { key: JSON.stringify([slug, params]), load }
}
