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
vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => 'cloud9-kia',
  usePageSearch: () => state.search,
  useTeamList: () => ({
    list: [
      { slug: 'cloud9-kia', name: 'Cloud9 Kia' },
      { slug: 'lyon', name: 'LYON' },
      { slug: 'g2', name: 'G2 Esports' },
    ],
  }),
}))

const patch = (value: string, games: number) => ({ value, games })

const FILTERS = {
  window: '2026',
  games: 40,
  events: [],
  seasons: [{ value: '2026', games: 40 }],
  patches: [patch('16.14', 4), patch('16.15', 4), patch('16.16', 4), patch('16.17', 20)],
  opponents: [{ value: 'lyon', games: 10 }],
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

const openPanel = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
  return screen.getByRole('dialog', { name: 'All filters' })
}

it('greys the game places while a side is set, and the sides while a game is set', () => {
  state.search = { side: 'blue' }
  const { unmount } = render(<PageFilters keys={['window', 'side', 'game']} />)
  let panel = openPanel()
  expect(within(panel).getByRole('button', { name: /^2/ }).getAttribute('aria-disabled')).toBe(
    'true',
  )
  expect(within(panel).getByText(/Pick a side or a game in the series, not both/)).toBeTruthy()
  unmount()
  state.search = { game: 2 }
  render(<PageFilters keys={['window', 'side', 'game']} />)
  panel = openPanel()
  expect(within(panel).getByRole('button', { name: /^Red/ }).getAttribute('aria-disabled')).toBe(
    'true',
  )
})

it('gives the reason of a greyed game place', () => {
  state.search = { side: 'blue' }
  render(<PageFilters keys={['window', 'side', 'game']} />)
  expect(
    within(openPanel()).getAllByText(/Pick a side or a game in the series, not both/),
  ).not.toHaveLength(0)
})

it('offers a patch range between two listed patches', () => {
  state.search = { window: '2026~patches-16.14-16.16' }
  render(<PageFilters keys={['window']} />)
  fireEvent.click(screen.getByRole('button', { name: /^Edit patch/ }))
  fireEvent.click(screen.getByRole('button', { name: 'to: 16.16' }))
  fireEvent.click(screen.getByRole('option', { name: /^16\.17/ }))
  expect(state.navigate).toHaveBeenCalledWith({
    to: '.',
    search: { window: '2026~patches-16.14-16.17' },
  })
})

it('greys an opponent the window does not list, and picks one into vs', () => {
  render(<PageFilters keys={['window', 'vs']} />)
  fireEvent.click(within(openPanel()).getByRole('button', { name: /^Opponent/ }))
  const g2 = screen.getByRole('option', { name: /^G2 Esports/ })
  expect(g2.getAttribute('aria-disabled')).toBe('true')
  expect(g2.textContent).toContain('No games against G2 Esports in Season 2026')
  fireEvent.click(screen.getByRole('option', { name: /^LYON/ }))
  expect(state.navigate).toHaveBeenCalledWith({ to: '.', search: { vs: 'lyon' } })
})

it('shows no window chips on a page without the window filter', () => {
  render(<PageFilters keys={['side']} />)
  expect(screen.queryByText(/^Season:/)).toBeNull()
  expect(screen.queryByText(/^Patch:/)).toBeNull()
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
  expect(screen.getByRole('button', { name: /^Edit season/ })).toBeTruthy()
  expect(screen.getByRole('button', { name: /^Edit patch/ })).toBeTruthy()
})

it('Clear all clears the opponent where the page offers it', () => {
  state.search = { window: '2026', vs: 'lyon', side: 'blue' }
  render(<PageFilters keys={['window', 'vs', 'side']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { window: undefined, vs: undefined, side: undefined },
  })
})

it('Clear all keeps vs on a window-only page such as the Draft board', () => {
  state.search = { window: '2026', vs: 'lyon' }
  render(<PageFilters keys={['window']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { window: undefined, vs: 'lyon' },
  })
})
