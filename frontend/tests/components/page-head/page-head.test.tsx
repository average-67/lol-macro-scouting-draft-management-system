import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Rate } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { MAP_IMAGE } from '@/components/shared/champion-icon'

const rate = (x: number, n: number): Rate => ({
  x,
  n,
  unit: 'games',
  low: null,
  high: null,
  thin: n < 8,
})

const win = (value: string, kind: string, played: number) => ({
  value,
  kind,
  played,
  first: null,
  last: null,
  thin: false,
})

const FILTERS = {
  scope: { window: '2026', played: 40 },
  meta: null,
  events: [],
  seasons: [],
  patches: [],
  windows: [win('all', 'all', 142), win('2026', 'season', 40), win('2025', 'season', 6)],
}

const TEAM = {
  slug: 'cloud9-kia',
  name: 'Cloud9 Kia',
  events: ['LCS - Split 1 2026', 'LCS - Split 3 2026'],
}

const state = vi.hoisted(() => ({
  path: '/teams/$team/players',
  slug: 'cloud9-kia' as string | undefined,
  search: {} as Record<string, unknown>,
  window: '2026',
  habits: vi.fn(),
  filters: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  useMatch: () => ({ fullPath: state.path }),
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
  useTeamList: () => ({ list: [TEAM] }),
}))
vi.mock('@/api/generated', () => ({
  useDraftHabits: state.habits,
  useFilters: state.filters,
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
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

const scopeLine = () => screen.getByRole('heading', { level: 1 }).parentElement!.nextElementSibling

it('names the page from the nav, the team with its league, and the scope as window and games', () => {
  render(<PageHead answer={{ window: '2026', played: 40 }} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Players')
  expect(screen.getByText(/Cloud9 Kia, LCS/).textContent).toBe('{ Cloud9 Kia, LCS }')
  expect(scopeLine()?.textContent).toBe('Season 2026, 40 games')
  expect(scopeLine()?.className).toContain('text-muted-foreground')
})

it('takes the title and the game count from its props', () => {
  render(
    <PageHead title="Scouting Cloud9 Kia" answer={{ window: '2026', played: 40 }} games={12} />,
  )
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Scouting Cloud9 Kia')
  expect(scopeLine()?.textContent).toBe('Season 2026, 12 games')
})

it('notes the fallback window and asks /habits in the window the answer used', () => {
  state.search = { window: '2025' }
  state.window = '2025'
  render(<PageHead answer={{ window: '2026', played: 40 }} />)
  expect(scopeLine()?.textContent).toBe('Season 2026, 40 games')
  expect(
    screen.getByText(
      'Using Season 2026: Season 2025 has too few games for this team or the opponent.',
    ),
  ).toBeTruthy()
  expect(state.habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
  expect(screen.getByText('Games won').parentElement?.textContent).toContain('12/20')
})

it('fixed: reads its own window with no fallback note and no filters, and the KPIs follow it', () => {
  state.path = '/teams/$team/jungle'
  state.search = { window: 'all' }
  state.window = 'all'
  render(<PageHead fixed filters={['window']} answer={{ window: '2026', played: 78 }} />)
  expect(scopeLine()?.textContent).toBe('Season 2026, 78 games')
  expect(screen.queryByText(/has too few games/)).toBeNull()
  expect(screen.queryByRole('group', { name: 'Filters' })).toBeNull()
  expect(state.habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
})

it('plain: no team line, no KPIs and no scope line', () => {
  render(<PageHead title="Terms of service" plain answer={{ window: '2026', played: 40 }} />)
  expect(screen.queryByText(/Cloud9 Kia/)).toBeNull()
  expect(screen.queryByText('Games won')).toBeNull()
  expect(state.habits).not.toHaveBeenCalled()
  expect(screen.queryByText(/40 games/)).toBeNull()
})

it('sub: a plain page puts its sub line inside the head, under the heading', () => {
  const { container } = render(
    <PageHead title="Can you trust the draft lists?" sub="Each list is tested." plain />,
  )
  const sub = screen.getByText('Each list is tested.')
  expect(container.querySelector('[data-head]')?.contains(sub)).toBe(true)
  expect(scopeLine()).toBe(sub)
  expect(sub.className).toContain('text-muted-foreground')
})

it('filters: shows the page filters, with the quick bar only when asked', () => {
  const { unmount } = render(<PageHead filters={['window', 'side']} />)
  expect(screen.getByRole('group', { name: 'Filters' })).toBeTruthy()
  expect(screen.queryByRole('group', { name: 'Recent games' })).toBeNull()
  unmount()
  render(<PageHead filters={['window']} quick />)
  expect(screen.getByRole('group', { name: 'Recent games' })).toBeTruthy()
})

it('defaultWindow: the filters ask the page default when the URL has no window', () => {
  render(<PageHead filters={['window']} defaultWindow="all" />)
  expect(state.filters).toHaveBeenCalledWith(
    'cloud9-kia',
    { window: 'all' },
    { query: { enabled: true } },
  )
})

it('art: one image under the mask, the Rift map by default, with no opacity on the wrapper', () => {
  const { container, unmount } = render(<PageHead />)
  const map = container.querySelector('img')!
  expect(map.getAttribute('src')).toBe(MAP_IMAGE)
  expect(map.className).toContain('opacity-60')
  expect(map.parentElement?.className).not.toMatch(/opacity/)
  unmount()
  const other = render(<PageHead art="splash.jpg" />)
  expect(other.container.querySelectorAll('img')).toHaveLength(1)
  expect(other.container.querySelector('img')?.getAttribute('src')).toBe('splash.jpg')
})

it('Status: a 520 px skeleton while loading', () => {
  render(<Status pending />)
  const s = screen.getByRole('status', { name: 'Loading' })
  expect(s.dataset.slot).toBe('skeleton')
  expect(s.className).toContain('h-[520px]')
  expect(s.className).toContain('bg-accent-tint')
})
