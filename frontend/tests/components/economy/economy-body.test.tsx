import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { EconomyOut } from '@/api/generated'
import { EconomyBody } from '@/components/economy/economy-body'

vi.mock('@/hooks/use-lineup', () => ({
  useLineup: () => ({
    lineup: [{ name: 'Caps', role: 'mid' }],
    player: (name: string) => (name === 'Caps' ? { to: `/players/${name}` } : undefined),
  }),
}))
vi.mock('@/hooks/use-teams', () => ({ useTeamName: () => 'Fnatic' }))
vi.mock('@/hooks/use-five', () => ({ useFive: () => [], mainOf: () => undefined }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))

vi.mock('@/components/shared/champion-icon', () => ({ useSplash: () => '' }))
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))

afterEach(cleanup)

const economy = {
  gd15: null,
  ladder: [],
  control_wards: null,
  outer_plates: null,
  roles: [
    { role: 'mid', gold_diff_15: 200, games: 10 },
    { role: 'top', gold_diff_15: 100, games: 10 },
  ],
  players: [{ name: 'Caps', role: 'mid', games: 10, cs_per_min_15: 9, league_cs_per_min_15: 8 }],
} as unknown as EconomyOut

it('a lane and a farm row open the player of the lane, a lane without one stays plain', () => {
  render(<EconomyBody e={economy} />)
  const links = screen.getAllByRole('link')
  expect(links.map((a) => a.getAttribute('href'))).toEqual(['/players/Caps', '/players/Caps'])
  expect(screen.queryByRole('link', { name: 'top' })).toBeNull()
})
