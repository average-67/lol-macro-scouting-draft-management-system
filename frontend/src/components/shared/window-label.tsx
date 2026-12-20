import { useHistoryGames } from '@/hooks/use-history-games'
import { useScouting } from '@/hooks/use-teams'
import { windowLabel } from '@/lib/nav/window'
import { GamesLink } from './games-link'

/** "Spring 2026, 22 games": the window an answer counted and the team's games in it; the count opens the games. */
export function WindowLabel({ window, games }: { window: string; games: number }) {
  const { f } = useScouting()
  const load = useHistoryGames({ window, opponent: undefined })
  return (
    <span>
      {windowLabel(window, f)}, <GamesLink load={load}>{games} games</GamesLink>
    </span>
  )
}
