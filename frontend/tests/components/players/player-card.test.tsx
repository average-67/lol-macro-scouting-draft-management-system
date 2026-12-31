import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PoolChampion } from '@/api/generated'
import { AlsoPlays } from '@/components/players/player-card'

vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ champion: () => ({}) }) }))
vi.mock('@tanstack/react-router', () => ({ Link: () => null }))
vi.mock('@/components/shared/pictures/champion-icon', () => ({
  ChampionIcon: () => null,
  TileArt: () => null,
  useSplash: () => '',
}))

it('another champion says in words how often they took it when open', () => {
  const rate = { count: 9, total: 20 }
  const c = { champion: 'Azir', games: rate, won: rate, open_picked: { count: 11, total: 20 } }
  render(<AlsoPlays c={c as PoolChampion} />)
  expect(document.body.textContent).toMatch(/Picked 45%.*, 55%.*when open/)
})
