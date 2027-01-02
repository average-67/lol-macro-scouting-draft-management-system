import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Share } from '@/api/generated'
import { PageHead } from '@/components/page-head/page-head'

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
  habits: vi.fn(),
  filters: vi.fn(),
}))

vi.mock('@/hooks/data/use-form', () => ({ useForm: () => [] }))
vi.mock('@/components/page-head/head-art', () => ({ HeadArt: () => null }))
type LinkProps = { to: string; params: { team: string }; children: ReactNode }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, params, children }: LinkProps) => (
    <a href={to.replace('$team', params.team)}>{children}</a>
  ),
  useMatch: () => ({ fullPath: state.path }),
  useMatches: () => [],
  useNavigate: () => vi.fn(),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useScouting: () => ({
    slug: state.slug,
    search: state.search,
    f: FILTERS,
    team: state.slug ? TEAM : undefined,
  }),
  useRouteTeam: () => state.slug,
  useTab: () => 'overview',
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

it('names the team with its region, then the page from the nav, and does not repeat the filters', () => {
  const { container } = render(<PageHead answer={{ window: '2026', games: 40 }} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Players')
  expect(container.querySelector('[data-head]')?.textContent).toBe('{ Cloud9 Kia, LCS }Players')
  expect(scopeLine()).toBeNull()
})

it('says how many of the games have in-game detail, on a page that counts only those', () => {
  const answer = { window: '2026', games: 40 }
  const { rerender } = render(<PageHead sub="Start here" answer={answer} detail={31} />)
  expect(scopeLine()?.textContent).toContain('31/40 games have in-game detail.')
  rerender(<PageHead sub="Start here" answer={answer} detail={40} />)
  expect(scopeLine()).toBeNull()
})

it('Start shows the team figures, in the window the answer used', () => {
  state.path = '/teams/$team/'
  state.search = { window: '2025' }
  render(<PageHead answer={{ window: '2026', games: 40 }} />)
  expect(state.habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
  expect(screen.getByText('Games won').parentElement?.textContent).toContain('12/20')
})

it('without a team: no team line and no KPIs', () => {
  state.slug = undefined
  render(<PageHead title="Terms of service" />)
  expect(screen.queryByText(/Cloud9 Kia/)).toBeNull()
  expect(screen.queryByText('Games won')).toBeNull()
  expect(state.habits).not.toHaveBeenCalled()
})

it('filters: open on all games when the URL has no window', () => {
  render(<PageHead filters={['window']} />)
  expect(state.filters).toHaveBeenCalledWith(
    'cloud9-kia',
    { window: 'all' },
    { query: { enabled: true } },
  )
})
