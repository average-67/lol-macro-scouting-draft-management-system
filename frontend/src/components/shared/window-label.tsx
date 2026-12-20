import type { Window } from '@/api/generated'
import { useHistoryGames } from '@/hooks/use-history-games'
import { windowKey, windowLabel } from '@/lib/nav/window'
import { GamesLink } from './games-link'

/** "Spring 2026, 22 games": the window an answer counted and the team's games in it; the count opens the games. */
export function WindowLabel({ window, games }: { window: Window | string; games: number }) {
  const load = useHistoryGames({ window: windowKey(window), opponent: undefined })
  return (
    <span>
      {windowLabel(window)}, <GamesLink load={load}>{games} games</GamesLink>
    </span>
  )
}
