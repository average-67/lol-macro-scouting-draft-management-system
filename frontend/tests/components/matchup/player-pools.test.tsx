import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MatchupOut } from '@/api/generated'
import { ComfortPools } from '@/components/matchup/matchup-blocks'
import { EmptyPoolRow } from '@/components/matchup/player-pools'

vi.mock('@/components/shared/pick-icon', () => ({
  PickIcon: ({ name, className }: { name: string; className?: string }) => (
    <button className={className}>{name}</button>
  ),
}))

afterEach(cleanup)

const pool = (champion: string) => ({
  champion,
  games: { count: 5, total: 20 },
  won: { count: 2, total: 5 },
})

describe('player pools', () => {
  it('dims the pool champions that are not open', () => {
    render(
      <ul>
        <EmptyPoolRow
          p={{ player: 'Faker', champions: ['Azir'], left: 1, pool: [pool('Ahri'), pool('Azir')] }}
        />
      </ul>,
    )
    expect(screen.getByText('Ahri').className).toContain('opacity-45')
    expect(screen.getByText('Azir').className).not.toContain('opacity-45')
    expect(screen.getByText('1 of 2 open')).toBeTruthy()
  })

  it('lists the meetings with a ban on the pool as x of n', () => {
    const m = {
      empty_pools: [],
      bans_on_player: [{ player: 'Faker', rate: { count: 9, total: 12 } }],
    } as unknown as MatchupOut
    render(<ComfortPools m={m} team="Alpha" opponent="Beta" />)
    expect(screen.getByRole('listitem').textContent).toContain('9/12')
    expect(screen.getByText('No player is down to one comfort champion or none.')).toBeTruthy()
  })
})
