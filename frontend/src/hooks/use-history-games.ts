import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext } from 'react'
import { getHistoryQueryKey, history, type HistoryParams } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { type GameItem, gameItems } from '@/lib/text/game-items'
import { usePageSearch, useScouting } from './use-teams'

/** Set around a block about another team than the page's: its counts open that team's games. */
export const GamesOf = createContext<{ team: string; window: string } | undefined>(undefined)

/** The games a number on the page counts: the page's window, side and game, then the caller's own cut. */
export function useHistoryGames(extra: HistoryParams = {}) {
  const page = useScouting()
  const { side, game } = usePageSearch()
  const of = useContext(GamesOf)
  const client = useQueryClient()
  const slug = of?.team ?? page.slug
  const params = of
    ? { window: of.window, ...extra }
    : { window: page.window, side, game_number: game, ...extra }
  const load = async (): Promise<GameItem[]> => {
    const res = await client.fetchQuery({
      queryKey: getHistoryQueryKey(slug ?? '', params),
      queryFn: ({ signal }) => history(slug ?? '', params, { signal }),
    })
    const out = ok(res)
    if (!out) throw new Error(`history ${res.status}`)
    return gameItems(out)
  }
  return { key: JSON.stringify([slug, params]), load }
}
