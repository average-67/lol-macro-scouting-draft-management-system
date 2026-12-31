import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOpponentOff } from '@/hooks/address/page-scope'

const filters = (window: string, opponents: string[]) => ({
  window,
  games: 10,
  events: [],
  patches: [],
  seasons: [],
  opponents: opponents.map((value) => ({ value, games: 3 })),
})

type Answer = ReturnType<typeof filters> | undefined

const state = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  answers: {} as Record<string, unknown>,
}))

vi.mock('@/hooks/data/use-teams', () => ({
  useRouteTeam: () => 'cloud9-kia',
  usePageSearch: () => state.search,
}))
vi.mock('@/api/generated', () => ({
  useTeams: () => ({
    data: { status: 200, data: [{ slug: 'g2-esports', name: 'G2 Esports' }] },
  }),
  useFilterValues: (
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
})
