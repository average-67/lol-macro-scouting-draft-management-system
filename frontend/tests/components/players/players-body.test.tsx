import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Player, PlayersOut } from '@/api/generated'
import { Body } from '@/components/players/players-body'

vi.mock('@/components/players/player-card', () => ({
  PlayerCard: ({ p }: { p: Player }) => <p>Open: {p.name}</p>,
}))
vi.mock('@/components/shared/pick-chip', () => ({ PickChip: () => null }))
const address = vi.hoisted(() => ({ player: undefined as string | undefined }))
vi.mock('@/hooks/use-pick', () => ({ usePick: () => ({ pick: address.player }) }))

afterEach(cleanup)

const played = { count: 20, total: 20 }
const lineup = {
  players: ['Caps', 'Hans Sama'].map((name) => ({ name, role: 'mid', played, champions: [] })),
  also_played: [],
} as unknown as PlayersOut

it.each([
  ['Hans Sama', 'Hans Sama'],
  ['Nobody', 'Caps'],
  [undefined, 'Caps'],
])('with %s in the address, opens %s', (player, open) => {
  address.player = player
  render(<Body players={lineup} />)
  expect(screen.getByText(`Open: ${open}`)).toBeTruthy()
})
