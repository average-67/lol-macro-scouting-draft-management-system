import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Share } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'

const rate = (count: number, total: number): Share => ({ count, total })

const FILTERS = {
  window: '2026',
  games: 40,
  events: [],
  seasons: [
    { value: '2026', games: 40 },
    { value: '2025', games: 6 },
  ],
  patches: [],
  opponents: [],
}

const TEAM = { slug: 'cloud9-kia', name: 'Cloud9 Kia', competition: 'LCS', games: 40 }

const state = vi.hoisted(() => ({
  path: '/teams/$team/players',
  slug: 'cloud9-kia' as string | undefined,
  search: {} as Record<string, unknown>,
  window: '2026',
  habits: vi.fn(),
  filters: vi.fn(),
}))

vi.mock('@/components/page-head/head-art', () => ({ HeadArt: () => null }))
vi.mock('@/components/app/winter/scenes', () => ({ HeadWinter: () => null }))
vi.mock('@tanstack/react-router', () => ({
  useMatch: () => ({ fullPath: state.path }),
  useMatches: () => [],
  useNavigate: () => vi.fn(),
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({
    slug: state.slug,
    search: state.search,
    f: FILTERS,
    team: state.slug ? TEAM : undefined,
    window: state.window,
  }),
  useRouteTeam: () => state.slug,
  usePageSearch: () => state.search,
  useTeamList: () => ({ list: [TEAM], options: [], name: (slug: string) => slug }),
}))
vi.mock('@/api/generated', () => ({
  useHabits: state.habits,
  useFilterValues: state.filters,
  useTeams: () => ({}),
}))

beforeEach(() => {
  state.path = '/teams/$team/players'
  state.slug = 'cloud9-kia'
  state.search = {}
  state.window = '2026'
  state.habits.mockReset()
  state.habits.mockReturnValue({
    data: {
      status: 200,
      data: {
        record: { games: rate(12, 20), blue: rate(7, 10), red: rate(5, 10) },
      },
    },
  })
  state.filters.mockReset()
  state.filters.mockReturnValue({
    data: { status: 200, data: FILTERS },
    isLoading: false,
  })
  HTMLCanvasElement.prototype.getContext = () => null
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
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

const scopeLine = () => document.querySelector('[data-scope]')

it('names the page from the nav, the team with its region, and the scope as window and games', () => {
  render(<PageHead answer={{ window: '2026', games: 40 }} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Players')
  expect(screen.getByText(/Cloud9 Kia, LCS/).textContent).toBe('{ Cloud9 Kia, LCS }')
  expect(scopeLine()?.textContent).toBe('Season 2026, 40 games')
  expect(scopeLine()?.className).toContain('text-muted-foreground')
})

it('takes the title and the game count from its props', () => {
  render(<PageHead title="Scouting Cloud9 Kia" answer={{ window: '2026', games: 40 }} games={12} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Scouting Cloud9 Kia')
  expect(scopeLine()?.textContent).toBe('Season 2026, 12 games')
})

it('says how many of the games have in-game detail, on a page that counts only those', () => {
  const answer = { window: '2026', games: 40 }
  const { rerender } = render(<PageHead answer={answer} detail={31} />)
  expect(scopeLine()?.textContent).toBe('Season 2026, 40 games, 31 with in-game detail')
  rerender(<PageHead answer={answer} detail={40} />)
  expect(scopeLine()?.textContent).toBe('Season 2026, 40 games')
})

it('notes the fallback window and asks /habits in the window the answer used', () => {
  state.search = { window: '2025' }
  state.window = '2025'
  render(<PageHead answer={{ window: '2026', games: 40 }} />)
  expect(scopeLine()?.textContent).toContain('Season 2026, 40 games')
  expect(
    screen.getByText(
      'Using Season 2026: Season 2025 has too few games for this team or the opponent.',
    ),
  ).toBeTruthy()
  expect(state.habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
  expect(screen.getByText('Games won').parentElement?.textContent).toContain('12 of 20')
})

it('fixed: reads its own window with no fallback note, and the KPIs follow it', () => {
  state.path = '/teams/$team/jungle'
  state.search = { window: 'all' }
  state.window = 'all'
  render(<PageHead fixed answer={{ window: '2026', games: 78 }} />)
  expect(scopeLine()?.textContent).toBe('Season 2026, 78 games')
  expect(screen.queryByText(/has too few games/)).toBeNull()
  expect(state.habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
})

it('without a team: no team line and no KPIs', () => {
  state.slug = undefined
  render(<PageHead title="Terms of service" />)
  expect(screen.queryByText(/Cloud9 Kia/)).toBeNull()
  expect(screen.queryByText('Games won')).toBeNull()
  expect(state.habits).not.toHaveBeenCalled()
})

it('sub: a plain page puts its sub line inside the head, under the heading', () => {
  const { container } = render(
    <PageHead title="Can you trust the draft lists?" sub="Each list is tested." />,
  )
  const sub = screen.getByText('Each list is tested.')
  expect(container.querySelector('[data-head]')?.contains(sub)).toBe(true)
})

it('filters: shows the page filters only when asked', () => {
  const { unmount } = render(<PageHead filters={['window', 'side']} />)
  expect(screen.getByRole('group', { name: 'Filters' })).toBeTruthy()
  unmount()
  render(<PageHead />)
  expect(screen.queryByRole('group', { name: 'Filters' })).toBeNull()
})

it('filters: open on all games when the URL has no window', () => {
  render(<PageHead filters={['window']} />)
  expect(state.filters).toHaveBeenCalledWith(
    'cloud9-kia',
    { window: 'all' },
    { query: { enabled: true } },
  )
})

it('Status: a 520 px skeleton while loading', () => {
  render(<Status pending />)
  const s = screen.getByRole('status', { name: 'Loading' })
  expect(s.dataset.slot).toBe('skeleton')
  expect(s.className).toContain('h-[520px]')
})
