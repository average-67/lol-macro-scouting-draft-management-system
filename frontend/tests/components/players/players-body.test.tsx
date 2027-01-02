import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Player, PlayersOut } from '@/api/generated'
import { Body } from '@/components/players/players-body'

vi.mock('@/components/players/player-card', () => ({
  PlayerHero: ({ p }: { p: Player }) => <p>Open: {p.name}</p>,
}))
vi.mock('@/components/players/held-calls', () => ({ HeldCalls: () => null }))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamName: () => 'Fnatic',
  useRouteTeam: () => 'fnatic',
  usePageSearch: () => ({}),
}))
const address = vi.hoisted(() => ({ player: undefined as string | undefined }))
vi.mock('@/hooks/address/use-pick', () => ({ usePick: () => ({ pick: address.player }) }))

afterEach(cleanup)

const played = { count: 20, total: 20 }
const lineup = {
  players: ['Caps', 'Hans Sama'].map((name) => ({
    name,
    role: 'mid',
    played,
    champions: [],
    numbers: [],
  })),
  also_played: [],
  assists: [],
  roster: [],
} as unknown as PlayersOut

it.each([
  ['Hans Sama', 'Hans Sama'],
  [undefined, 'Caps'],
])('with %s in the address, opens %s', (player, open) => {
  address.player = player
  render(<Body players={lineup} />)
  expect(screen.getByText(`Open: ${open}`)).toBeTruthy()
})

it('says so when the player in the address is not in the lineup and opens nobody', () => {
  address.player = 'Zven'
  render(<Body players={lineup} />)
  expect(screen.getByText('Zven is not in this lineup')).toBeTruthy()
  expect(
    screen.getByText('This page shows who played the latest game of Fnatic with these filters.'),
  ).toBeTruthy()
  expect(screen.queryByText(/^Open:/)).toBeNull()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
})
