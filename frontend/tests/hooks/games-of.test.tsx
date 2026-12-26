import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { history } from '@/api/generated'
import { GamesOf, useHistoryGames } from '@/hooks/use-history-games'

vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  history: vi.fn(async () => ({ status: 200, data: { matches: [] } })),
  filters: vi.fn(async () => ({ status: 404 })),
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({ slug: 'alpha', window: 'all' }),
  usePageSearch: () => ({ vs: 'beta' }),
  useTeamList: () => ({ name: (s: string) => s }),
}))

it("opens the other team's games in a block about that team", async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
      <GamesOf value={{ team: 'beta', window: '2026' }}>{children}</GamesOf>
    </QueryClientProvider>
  )
  const { result } = renderHook(() => useHistoryGames({ champion: 'Ahri' }), { wrapper })
  await result.current.load()
  expect(history).toHaveBeenCalledWith(
    'beta',
    { window: '2026', champion: 'Ahri' },
    expect.anything(),
  )
})
