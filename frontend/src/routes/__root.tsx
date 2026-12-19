import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'
import { AppShell } from '@/components/legacy/shell'

/** Every page reads the scouted team, the window and (for matchup pages) our own team from the URL. */
export type Search = {
  team: string
  window?: string
  opponent?: string
  side?: 'blue' | 'red'
  game?: number
  role?: string
  gone?: string
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  validateSearch: (search: Record<string, unknown>): Search => ({
    team: typeof search.team === 'string' ? search.team : 'cloud9-kia',
    window:
      typeof search.window === 'string' || typeof search.window === 'number'
        ? String(search.window)
        : undefined,
    opponent: typeof search.opponent === 'string' ? search.opponent : undefined,
    side: search.side === 'blue' || search.side === 'red' ? search.side : undefined,
    game: [1, 2, 3, 4, 5].includes(Number(search.game)) ? Number(search.game) : undefined,
    role: typeof search.role === 'string' ? search.role : undefined,
    gone: typeof search.gone === 'string' ? search.gone : undefined,
  }),
  component: AppShell,
})
