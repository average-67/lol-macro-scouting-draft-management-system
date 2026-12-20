import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOpponentOff, useScope } from '@/hooks/page-scope'

const win = (value: string, kind: string, also?: string[]) => ({
  value,
  kind,
  also,
  played: 10,
  first: null,
  last: null,
  thin: false,
})

const filters = (window: string, opponents: string[], windows = [win(window, 'season')]) => ({
  window,
  games: 10,
  events: [],
  patches: [],
  seasons: [],
  windows,
  opponents: opponents.map((team) => ({ team, played: 3 })),
})

type Answer = ReturnType<typeof filters> | undefined

const state = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  window: '2026',
  f: undefined as unknown,
  answers: {} as Record<string, unknown>,
}))

vi.mock('@/hooks/use-teams', () => ({
  useRouteTeam: () => 'cloud9-kia',
  usePageSearch: () => state.search,
  useScouting: () => ({ search: state.search, f: state.f, window: state.window }),
}))
vi.mock('@/api/generated', () => ({
  useTeams: () => ({
    data: { status: 200, data: [{ slug: 'g2-esports', name: 'G2 Esports' }] },
  }),
  useFilters: (
    _team: string,
    params: { window?: string },
    opts: { query: { enabled: boolean } },
  ) => {
    const data = opts.query.enabled ? (state.answers[params.window ?? ''] as Answer) : undefined
    return { data: data && { status: 200, data } }
  },
}))

beforeEach(() => {
  state.search = {}
  state.window = '2026'
  state.f = filters('2026', [], [win('all', 'all'), win('2026', 'season'), win('2025', 'season')])
  state.answers = {}
})

describe('useOpponentOff', () => {
  const off = () => renderHook(() => useOpponentOff()).result.current

  it('gives no reasons until the filters answer', () => {
    state.search = { window: '2025' }
    expect(off()).toBeUndefined()
  })

  it('greys a team with no games in the window, by name, and leaves a listed one', () => {
    state.search = { window: '2025' }
    state.answers['2025'] = filters('2025', ['lyon'])
    const reason = off()!
    expect(reason('lyon')).toBeUndefined()
    expect(reason('g2-esports')).toBe('No games for G2 Esports in Season 2025')
    expect(reason('t1')).toBe('No games for t1 in Season 2025')
  })

  it('with no window, also offers the teams of the latest season and names both', () => {
    const windows = [
      win('patches-16.8-16.10', 'meta'),
      win('2025', 'season'),
      win('2026', 'season'),
    ]
    state.answers[''] = filters('patches-16.8-16.10', ['lyon'], windows)
    expect(off()).toBeUndefined()
    state.answers['2026'] = filters('2026', ['t1'])
    const reason = off()!
    expect(reason('lyon')).toBeUndefined()
    expect(reason('t1')).toBeUndefined()
    expect(reason('g2-esports')).toBe(
      'No games for G2 Esports in Patches 16.8–16.10 or Season 2026',
    )
  })
})

describe('useScope', () => {
  const scope = (...args: Parameters<typeof useScope>) =>
    renderHook(() => useScope(...args)).result.current

  it('prints the window the answer used and its games, or the count it is given', () => {
    expect(scope({ window: '2025', games: 6 })).toEqual({
      line: 'Season 2025, 6 games',
      note: undefined,
      window: '2025',
      games: 6,
    })
    expect(scope({ window: '2025', games: 6 }, 4).line).toBe('Season 2025, 4 games')
    expect(scope().line).toBe('Season 2026')
  })

  it('notes a fallback window only when the URL asked for another one', () => {
    expect(scope({ window: '2025', games: 6 }).note).toBeUndefined()
    state.search = { window: '2026' }
    expect(scope({ window: '2025', games: 6 }).note).toBe(
      'Using Season 2025: Season 2026 has too few games for this team or the opponent.',
    )
    expect(scope({ window: '2025', games: 6 }, undefined, true).note).toBeUndefined()
  })

  it('gives no note when the answer used a window the API lists as the same games', () => {
    state.f = filters('2026', [], [win('2026', 'season', ['all'])])
    state.search = { window: 'all' }
    state.window = 'all'
    expect(scope({ window: '2026', games: 10 }).note).toBeUndefined()
  })
})
