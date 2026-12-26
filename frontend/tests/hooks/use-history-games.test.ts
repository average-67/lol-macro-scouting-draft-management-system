import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { history } from '@/api/generated'
import { useHistoryGames } from '@/hooks/use-history-games'

vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  history: vi.fn(async () => ({ status: 200, data: { matches: [] } })),
  filters: vi.fn(async () => ({ status: 404 })),
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({ slug: 'alpha', window: '2026' }),
  usePageSearch: () => ({ vs: 'beta', side: 'red', game: 2 }),
  useTeamList: () => ({ name: (s: string) => s }),
}))

it('asks for the games the page counts: its window, side and game, never the picked opponent', async () => {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
  const { result } = renderHook(() => useHistoryGames({ champion: 'Ahri', how: 'picked' }), {
    wrapper,
  })
  await result.current.load()
  expect(history).toHaveBeenCalledWith(
    'alpha',
    {
      window: '2026',
      side: 'red',
      game_number: 2,
      champion: 'Ahri',
      how: 'picked',
    },
    expect.anything(),
  )
})
