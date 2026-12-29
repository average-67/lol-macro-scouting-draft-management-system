import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Share } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Verdict } from '@/components/shared/layout'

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
  expect(document.title).toBe('Players | Cloud9 Kia | Lookout')
  expect(scopeLine()).toBeNull()
})

it('puts the answer of the page under the heading, in place of the sub line', () => {
  const { container } = render(
    <>
      <PageHead sub="Pick a player." />
      <Verdict line={{ lead: 'Blaber leads the team.', rest: '12/20 games' }} empty="" />
    </>,
  )
  const head = container.querySelector('[data-head]')
  expect(head?.contains(screen.getByText('Blaber leads the team.'))).toBe(true)
  expect(screen.getByText('Pick a player.').parentElement?.className).toContain(':hidden')
})

it('takes the title from its props', () => {
  render(<PageHead title="Scouting Cloud9 Kia" />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Scouting Cloud9 Kia')
})

it('says how many of the games have in-game detail, on a page that counts only those', () => {
  const answer = { window: '2026', games: 40 }
  const { rerender } = render(<PageHead answer={answer} detail={31} />)
  expect(scopeLine()?.textContent).toBe('31 of 40 games have in-game detail')
  rerender(<PageHead answer={answer} detail={40} />)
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

it('sub: a page puts its sub line inside the head', () => {
  const { container } = render(
    <PageHead answer={{ window: '2026', games: 40 }} sub="Each list is tested." />,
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
