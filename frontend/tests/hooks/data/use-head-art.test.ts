import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const at = vi.hoisted(() => ({
  page: 'champions',
  picked: undefined as object | undefined,
  vs: undefined as string | undefined,
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useScouting: () => ({ slug: 'a', window: 'all', search: { vs: at.vs } }),
  useTeamList: () => ({ name: (s: string) => s.toUpperCase() }),
  useTab: () => at.page,
}))
vi.mock('@/hooks/address/use-head-pick', () => ({ useHeadPick: () => at.picked }))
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

import { useHeadArt } from '@/hooks/data/use-head-art'
import { tipText } from '@/lib/stats/tip'

const art = () => renderHook(useHeadArt).result.current!
const tips = () => art().slices?.map((s) => tipText(s.tip!))

beforeEach(() => {
  at.page = 'champions'
  at.picked = undefined
  at.vs = undefined
})

it('cuts the banner into the champions of the team, the most played on the right', () => {
  expect(tips()).toEqual(['Jinx\nGames won\n50%, 5/10 games', 'Ahri\nGames won\n50%, 15/30 games'])
})

it('shows what each player plays on Players', () => {
  at.page = 'players'
  expect(tips()).toEqual(['Wukong\nP, games won\n50%, 6/12 games'])
})

it('puts both teams side by side where a page is about both', () => {
  at.page = 'matchup'
  at.vs = 'b'
  expect(tips()).toEqual([
    'Jinx\nA, games won\n50%, 5/10 games',
    'Ahri\nA, games won\n50%, 15/30 games',
    'Wukong\nB, games won\n50%, 4/8 games',
  ])
  at.vs = 'a'
  expect(art().slices).toHaveLength(2)
  at.vs = 'b'
  at.page = 'champions'
  expect(art().slices).toHaveLength(2)
})

it('a picked champion fills the banner', () => {
  at.picked = { name: 'Jinx', icon: 'Jinx' }
  expect(art().pictures).toHaveLength(1)
})
