import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { PageFilters } from '@/components/filters/page-filters'
import { RANGE_RULE } from '@/components/filters/window-fields'

const state = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  navigate: vi.fn(),
  calls: [] as unknown[][],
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

const win = (value: string, kind: string, played: number) => ({
  value,
  kind,
  played,
  first: null,
  last: null,
  thin: false,
})
const patch = (p: string, played: number) => ({ patch: p, played, seasons: ['2026'], events: [] })

const FILTERS = {
  scope: { window: '2026', played: 40 },
  meta: null,
  events: [],
  seasons: [win('2026', 'season', 40)],
  windows: [
    win('all', 'all', 142),
    win('2026', 'season', 40),
    win('2026~patches-16.14-16.16', 'season_range', 12),
    win('last-10', 'last', 8),
    win('last-20', 'last', 20),
  ],
  patches: [patch('16.14', 4), patch('16.15', 4), patch('16.16', 4), patch('16.17', 20)],
  unavailable: [win('2026~patches-16.14-16.17', 'season_range', 32)],
  sides: [
    { value: 'blue', played: 18 },
    { value: 'red', played: 22 },
  ],
  slices: [1, 2, 3, 4].map((value) => ({ value, played: 6 })),
  opponents: [
    { team: 'lyon', played: 10 },
    { team: 'g2', played: 0 },
  ],
}

vi.mock('@/api/generated', () => ({
  useFilters: (...args: unknown[]) => {
    state.calls.push(args)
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

it('shows the reason of a greyed game place as text, not only for screen readers', () => {
  render(<PageFilters keys={['window', 'side', 'game']} />)
  const panel = openPanel()
  expect(within(panel).getByRole('button', { name: /^5/ }).getAttribute('aria-disabled')).toBe(
    'true',
  )
  const reason = within(panel).getByText(/Under 2 games at place 5 of a series in Season 2026/)
  expect(reason.closest('.sr-only')).toBeNull()
})

it('greys an unserved patch range with its game count and the rule line, no reason of its own', () => {
  state.search = { window: '2026~patches-16.14-16.16' }
  render(<PageFilters keys={['window']} />)
  fireEvent.click(screen.getByRole('button', { name: /^Edit patch/ }))
  fireEvent.click(screen.getByRole('button', { name: 'to: 16.16' }))
  const option = screen.getByRole('option', { name: /^16\.17/ })
  expect(option.getAttribute('aria-disabled')).toBe('true')
  expect(option.textContent).toContain('32 games')
  expect(option.querySelector('.text-caption')?.textContent).toBe(RANGE_RULE)
})

it('shows Last N chips with their kept label, enabled with an opponent set', () => {
  state.search = { vs: 'lyon' }
  render(<PageFilters keys={['window', 'vs']} quick />)
  const quick = screen.getByRole('group', { name: 'Recent games' })
  expect(within(quick).getByRole('button', { name: /^Last 10, 8 kept/ })).toBeTruthy()
  expect(
    within(quick)
      .getByRole('button', { name: /^Last 20/ })
      .getAttribute('aria-disabled'),
  ).toBe('false')
})

it('greys an opponent met under twice with the window, and picks one into vs', () => {
  render(<PageFilters keys={['window', 'vs']} />)
  fireEvent.click(within(openPanel()).getByRole('button', { name: /^Opponent/ }))
  const g2 = screen.getByRole('option', { name: /^G2 Esports/ })
  expect(g2.getAttribute('aria-disabled')).toBe('true')
  expect(g2.textContent).toContain('Under 2 meetings in Season 2026')
  fireEvent.click(screen.getByRole('option', { name: /^LYON/ }))
  expect(state.navigate).toHaveBeenCalledWith({ to: '.', search: { vs: 'lyon' } })
})

it('shows no window chips on a page without the window filter', () => {
  render(<PageFilters keys={['side']} />)
  expect(screen.queryByText(/^Season:/)).toBeNull()
  expect(screen.queryByText(/^Patch:/)).toBeNull()
})

it('asks /filters in the page default window when the URL has none', () => {
  render(<PageFilters keys={['window']} defaultWindow="all" />)
  expect(state.calls[0]).toEqual(['cloud9-kia', { window: 'all' }, { query: { enabled: true } }])
})

it('Clear all clears the opponent where the page offers it', () => {
  state.search = { window: 'last-10', vs: 'lyon', side: 'blue' }
  render(<PageFilters keys={['window', 'vs', 'side']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { window: undefined, vs: undefined, side: undefined },
  })
})

it('Clear all keeps vs on a window-only page such as the Draft board', () => {
  state.search = { window: 'last-10', vs: 'lyon' }
  render(<PageFilters keys={['window']} />)
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(state.navigate).toHaveBeenLastCalledWith({
    to: '.',
    search: { window: undefined, vs: 'lyon' },
  })
})
