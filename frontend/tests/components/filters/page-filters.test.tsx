import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { PageFilters } from '@/components/filters/page-filters'

const state = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  navigate: vi.fn(),
  calls: [] as unknown[][],
  empty: false,
}))

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'cloud9-kia',
  usePageSearch: () => state.search,
}))

const patch = (value: string, games: number) => ({ value, games })

const FILTERS = {
  window: '2026',
  games: 40,
  events: [],
  seasons: [{ value: '2026', games: 40 }],
  patches: [patch('16.14', 4), patch('16.15', 4), patch('16.16', 4), patch('16.17', 20)],
}

vi.mock('@/api/generated', () => ({
  useFilterValues: (...args: unknown[]) => {
    state.calls.push(args)
    if (state.empty && args[1]) return { data: { status: 404 }, isLoading: false }
    return { data: { status: 200, data: FILTERS }, isLoading: false }
  },
}))

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Element.prototype.scrollIntoView ??= () => {}

beforeEach(() => {
  state.search = {}
  state.calls = []
  state.empty = false
  state.navigate.mockClear()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

const openGames = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Edit games/ }))
  return screen.getByRole('dialog')
}

it('puts a side in the place of a game, and a game in the place of a side', () => {
  state.search = { game: 2 }
  const { unmount } = render(<PageFilters keys={['window', 'side', 'game']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Edit side: All' }))
  fireEvent.click(screen.getByRole('option', { name: 'Red' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { side: 'red', game: undefined },
  })
  unmount()
  state.search = { side: 'red' }
  render(<PageFilters keys={['window', 'side', 'game']} />)
  const games = openGames()
  fireEvent.click(within(games).getByRole('button', { name: 'Game 3' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { side: undefined, game: 3 },
  })
})

it('offers a patch range between two listed patches', () => {
  state.search = { window: '2026~patches-16.14-16.16' }
  render(<PageFilters keys={['window']} />)
  openGames()
  fireEvent.click(screen.getByRole('button', { name: 'Edit to: 16.16' }))
  fireEvent.click(screen.getByRole('option', { name: /^16\.17/ }))
  expect(state.navigate).toHaveBeenCalledWith({
    to: '.',
    search: { window: '2026~patches-16.14-16.17' },
  })
})

it('shows no games button on a page without the window filter', () => {
  render(<PageFilters keys={['side']} />)
  expect(screen.queryByRole('button', { name: /^Edit games/ })).toBeNull()
})

it('opens on all games when the URL has no window', () => {
  render(<PageFilters keys={['window']} />)
  expect(state.calls).toContainEqual([
    'cloud9-kia',
    { window: 'all' },
    { query: { enabled: true } },
  ])
})

it('keeps the season and patch choices when the window has no data', () => {
  state.empty = true
  state.search = { window: 'patch:1.1-1.1' }
  render(<PageFilters keys={['window']} />)
  const games = openGames()
  expect(within(games).getByRole('button', { name: /^Season 2026/ })).toBeTruthy()
  expect(within(games).getByRole('button', { name: /^Edit patches from/ })).toBeTruthy()
})

it('Clear all keeps the opponent, who is chosen in the sidebar', () => {
  state.search = { window: '2026', vs: 'lyon', side: 'blue' }
  render(<PageFilters keys={['window', 'side']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { window: undefined, vs: 'lyon', side: undefined, game: undefined },
  })
})
