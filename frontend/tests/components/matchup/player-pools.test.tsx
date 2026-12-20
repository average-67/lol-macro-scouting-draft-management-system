import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BansOnPlayerRow, EmptyPoolRow } from '@/components/matchup/player-pools'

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

  it('shows meetings as x of n', () => {
    render(
      <ul>
        <BansOnPlayerRow p={{ player: 'Faker', count: 2, total: 5 }} team="Alpha" />
      </ul>,
    )
    expect(screen.getByText(/2 of 5 meetings/)).toBeTruthy()
  })
})
