import type { Window } from '@/api/generated'
import { useHistoryGames } from '@/hooks/use-history-games'
import { windowKey, windowLabel } from '@/lib/nav/window'
import { GamesLink } from './games-link'
import { gamesLabel } from '@/lib/text/format'

/** "Spring 2026, 22 games": the window an answer counted and the team's games in it; the count opens the games. A side or game filter (`part`) is named before the count. */
export function WindowLabel({
  window,
  games,
  part,
}: {
  window: Window | string
  games: number
  part?: string
}) {
  const { load } = useHistoryGames({ window: windowKey(window) })
  return (
    <span>
      {windowLabel(window)}, {part && `${part}, `}
      <GamesLink load={load}>{gamesLabel(games)}</GamesLink>
    </span>
  )
}
