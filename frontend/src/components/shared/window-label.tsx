import { useScouting } from '@/hooks/use-teams'
import { windowLabel } from '@/lib/nav/window'

/** "Spring 2026, 22 games": the window an answer counted and the team's games in it. */
export function WindowLabel({ window, games }: { window: string; games: number }) {
  const { f } = useScouting()
  return (
    <span>
      {windowLabel(window, f)}, {games} games
    </span>
  )
}
