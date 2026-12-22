import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TeamEntry } from '@/api/generated'
import { useScouting, useTeamList, useTeamOption } from '@/hooks/use-teams'

const team = (more: Partial<TeamEntry>): TeamEntry => ({
  slug: 'cloud9-kia',
  name: 'Cloud9 Kia',
  games: 40,
  season: 2026,
  region: 'North America',
  country: 'us',
  tag: 'C9K',
  competition: 'LCS',
  all_games: 90,
  series: { count: 20, total: 38 },
  ...more,
})

const TEAMS = [
  team({}),
  team({
    slug: 'lyon',
    name: 'LYON',
    tag: '',
    all_games: 1,
    series: { count: 0, total: 0 },
    region: null,
    country: null,
  }),
]

const state = vi.hoisted(() => ({
  slug: undefined as string | undefined,
  search: {} as Record<string, unknown>,
  start: false,
  meta: undefined as string | undefined,
}))

vi.mock('@tanstack/react-router', () => ({
  useParams: () => ({ team: state.slug }),
  useSearch: () => state.search,
  useMatch: () => (state.start ? {} : undefined),
}))
vi.mock('@/api/generated', () => ({
  useTeams: () => ({ data: { status: 200, data: TEAMS } }),
  useFilterValues: () => ({
    data: { status: 200, data: { window: { key: state.meta ?? 'all', kind: 'meta' } } },
  }),
}))

beforeEach(() => {
  state.slug = 'cloud9-kia'
  state.search = {}
  state.start = false
  state.meta = undefined
})

describe('useTeamList', () => {
  it('builds a picker option from each team, with its league and series', () => {
    const { result } = renderHook(() => useTeamList())
    expect(result.current.options).toEqual([
      {
        slug: 'cloud9-kia',
        name: 'Cloud9 Kia',
        tag: 'C9K',
        sub: '90 games · 38 series',
        group: 'LCS',
        country: 'us',
        region: 'North America',
        tags: ['LCS', '20 of 38 series won'],
      },
      {
        slug: 'lyon',
        name: 'LYON',
        tag: 'LYO',
        sub: '1 game · 0 series',
        group: 'LCS',
        country: null,
        region: null,
        tags: ['LCS'],
      },
    ])
  })

  it('names a team by its slug when the list does not have it', () => {
    const { result } = renderHook(() => useTeamList())
    expect(result.current.name('lyon')).toBe('LYON')
    expect(result.current.name('t1')).toBe('t1')
  })

  it('finds one option by slug', () => {
    expect(renderHook(() => useTeamOption('lyon')).result.current?.tag).toBe('LYO')
    expect(renderHook(() => useTeamOption('t1')).result.current).toBeUndefined()
  })
})

describe('useScouting', () => {
  const window = () => renderHook(() => useScouting()).result.current.window

  it('reads the team of the route and its entry', () => {
    const { result } = renderHook(() => useScouting())
    expect(result.current.slug).toBe('cloud9-kia')
    expect(result.current.team?.name).toBe('Cloud9 Kia')
  })

  it('takes the window of the URL first', () => {
    state.search = { window: '2025' }
    state.meta = 'patches-16.8-16.10'
    expect(window()).toBe('2025')
  })

  it('defaults to all games on Start and to the meta window elsewhere', () => {
    state.meta = 'patches-16.8-16.10'
    expect(window()).toBe('patches-16.8-16.10')
    state.start = true
    expect(window()).toBe('all')
    state.start = false
    state.meta = undefined
    expect(window()).toBe('all')
  })
})
