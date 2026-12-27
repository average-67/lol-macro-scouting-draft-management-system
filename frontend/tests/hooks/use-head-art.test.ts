import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const at = vi.hoisted(() => ({
  page: 'champions',
  picked: undefined as object | undefined,
  vs: undefined as string | undefined,
}))
const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
}))
vi.mock('@/hooks/use-teams', () => ({
  useScouting: () => ({ slug: 'a', window: 'all', search: { vs: at.vs } }),
  useTeamList: () => ({ name: (s: string) => s.toUpperCase() }),
  useTab: () => at.page,
}))
vi.mock('@/hooks/use-head-pick', () => ({ useHeadPick: () => at.picked }))
const ok = (data: unknown) => ({ data: { status: 200, data }, isPending: false })
const row = (champion: string, count: number) => ({
  champion,
  picked: { count, total: 60 },
  won: { count: count / 2, total: count },
})
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useChampions: () => ok(['Ahri', 'Jinx', 'Wukong'].map((n) => ({ name: n, icon: n }))),
  useHabits: (team: string) =>
    ok({
      champions:
        team === 'a' ? [row('Jinx', 10), row('Ahri', 30), row('Unknown', 20)] : [row('Wukong', 8)],
    }),
  usePlayers: () => ok({ players: [{ name: 'P', champions: [row('Wukong', 12)] }] }),
}))

import { useHeadArt } from '@/hooks/use-head-art'

const art = () => renderHook(useHeadArt).result.current!
const search = () => navigate.mock.lastCall![0].search({ window: 'all', pick: 'Ahri' })

beforeEach(() => {
  at.page = 'champions'
  at.picked = undefined
  at.vs = undefined
})

it('cuts the banner into the champions of the team, the most played on the right', () => {
  expect(art().slices?.map((s) => s.tip)).toEqual([
    'Jinx, won 50% (5 of 10 games)',
    'Ahri, won 50% (15 of 30 games)',
  ])
  art().onPick?.('Jinx')
  expect(search()).toEqual({ window: 'all', pick: 'Jinx' })
})

it('shows what each player plays on Players, and picks the player', () => {
  at.page = 'players'
  expect(art().slices?.map((s) => s.tip)).toEqual(['P: Wukong, won 50% (6 of 12 games)'])
  art().onPick?.('P')
  expect(search()).toMatchObject({ player: 'P' })
})

it('puts both teams side by side where a page is about both', () => {
  at.page = 'matchup'
  at.vs = 'b'
  expect(art().slices?.map((s) => s.tip)).toEqual([
    'A: Jinx, won 50% (5 of 10 games)',
    'A: Ahri, won 50% (15 of 30 games)',
    'B: Wukong, won 50% (4 of 8 games)',
  ])
  at.page = 'champions'
  expect(art().slices).toHaveLength(2)
})

it('a page without a champion filter has nothing to pick, and Draft keeps its last champion', () => {
  at.page = 'economy'
  expect(art().onPick).toBeUndefined()
  at.page = 'draft'
  at.picked = { name: 'Jinx', icon: 'Jinx' }
  expect(art().pictures).toHaveLength(1)
  expect(art().onPick).toBeUndefined()
})
