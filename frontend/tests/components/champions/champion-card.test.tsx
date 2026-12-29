import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { TeamChampion } from '@/api/generated'
import { ChampionCard } from '@/components/champions/champion-card'

vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/components/shared/champion-icon', () => ({
  ChampionIcon: () => null,
  LoadingArt: () => null,
  Spells: () => null,
}))
vi.mock('@/hooks/use-teams', async () => ({
  ...(await import('../links-mock')).teams,
  usePageSearch: () => ({}),
}))
vi.mock('@/api/generated', () => ({
  usePlayers: () => ({ data: { status: 200, data: { players: [{ name: 'Faker' }] } } }),
}))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))

afterEach(cleanup)

const rate = { count: 9, total: 12 }
const item = (name: string) => ({ item: name, icon: 1, rate })

it('links the players, partners and items of a champion', () => {
  const c = {
    champion: 'Azir',
    picked: rate,
    won: rate,
    blue: rate,
    first_pick: rate,
    by_game_number: [],
    players: [
      { name: 'Faker', rate },
      { name: 'Zven', rate },
    ],
    played_with: [{ champion: 'Vi', rate }],
    ultimates_per_game: null,
    first_items: [item('Tear')],
    first_item_clock_s: null,
    items: [item('Boots')],
    detail_games: 12,
  } as unknown as TeamChampion
  render(<ChampionCard c={c} />)
  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(href('Faker')).toBe('/own/players/Faker')
  expect(screen.queryByRole('link', { name: 'Zven' })).toBeNull()
  expect(href('Vi')).toBe('/own/champions/Vi')
  expect(href('Tear')).toBe('/own/items/Tear')
  expect(href('Boots')).toBe('/own/items/Boots')
})
