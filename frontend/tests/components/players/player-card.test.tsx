import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Player } from '@/api/generated'
import { AlsoPlays, PoolBlock } from '@/components/players/player-card'

vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({ champion: (name: string) => ({ to: `/champions/${name}` }) }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/components/shared/champion-icon', () => ({
  ChampionIcon: () => null,
  TileArt: () => null,
  useSplash: () => '',
}))
vi.mock('@/components/shared/lane-leaders', () => ({ LaneLeaders: () => null }))
vi.mock('@/components/shared/player-flag', () => ({
  PlayerFlag: () => null,
  PlayerRegion: () => null,
}))

afterEach(cleanup)

const rate = { count: 9, total: 20 }
const player = {
  name: 'Caps',
  role: 'mid',
  played: rate,
  champions: [{ champion: 'Azir', games: rate, won: rate }],
} as unknown as Player

it('a champion in the pool opens Champions', () => {
  render(<PoolBlock p={player} list={player.champions} />)
  expect(screen.getByRole('link', { name: 'Azir' }).getAttribute('href')).toBe('/champions/Azir')
})

it('another champion says in words how often they took it when open', () => {
  render(<AlsoPlays c={{ ...player.champions[0]!, open_picked: { count: 11, total: 20 } }} />)
  expect(document.body.textContent).toMatch(/Picked 45%.*, 55%.*when open/)
})
