import { createContext, useContext } from 'react'
import { history, type HistoryParams } from '@/api/generated'
import { type GameItem, gameItems } from '@/lib/text/game-items'
import { usePageSearch, useScouting } from './use-teams'

/** Set around a block about another team than the page's: its counts open that team's games. */
export const GamesOf = createContext<{ team: string; window: string } | undefined>(undefined)

/** The games a number on the page counts: the page's window, side and game, then the caller's own cut. */
export function useHistoryGames(extra: HistoryParams = {}) {
  const page = useScouting()
  const { side, game } = usePageSearch()
  const of = useContext(GamesOf)
  const slug = of?.team ?? page.slug
  const params = of
    ? { window: of.window, ...extra }
    : { window: page.window, side, game_number: game, ...extra }
  const load = async (): Promise<GameItem[]> => {
    const r = await history(slug ?? '', params)
    if (r.status !== 200) throw new Error(`history ${r.status}`)
    return gameItems(r.data)
  }
  return { key: JSON.stringify([slug, params]), load }
}
