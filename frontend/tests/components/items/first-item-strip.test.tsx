import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { PlayerItems } from '@/api/generated'
import { FirstItemStrip } from '@/components/items/first-item-strip'

vi.mock('@/hooks/use-lineup', () => ({
  useLineup: () => ({
    lineup: [],
    player: (name: string) => (name === 'Zven' ? { to: `/players/${name}` } : undefined),
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/player-flag', () => ({ PlayerFlag: () => null }))

afterEach(cleanup)

const rate = { count: 20, total: 40 }
const zven = {
  name: 'Zven',
  role: 'bot',
  first_item_clock_s: 700,
  league_first_item_clock_s: 720,
  first_item_games: rate,
  first_item_by_12: rate,
  league_first_item_by_12: rate,
  first_items: [],
} as unknown as PlayerItems

it('both rows of a player open Players', () => {
  render(<FirstItemStrip players={[zven]} />)
  expect(screen.getAllByRole('link', { name: 'Zven' }).map((a) => a.getAttribute('href'))).toEqual([
    '/players/Zven',
    '/players/Zven',
  ])
})
