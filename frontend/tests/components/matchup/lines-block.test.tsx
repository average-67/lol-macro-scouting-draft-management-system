import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LinesBlock } from '@/components/matchup/lines-block'

const line = (champion: string, in_pool_of: string | null) => ({
  champion,
  rate: { count: 3, total: 4 },
  elsewhere: { count: 2, total: 20 },
  in_pool_of,
  instead: in_pool_of ? ['Ahri', 'Orianna', 'Syndra'] : [],
})

vi.mock('@/api/generated', async (orig) => ({
  ...(await orig<object>()),
  useLines: () => ({
    isPending: false,
    data: {
      status: 200,
      data: { protect: [line('Azir', 'Faker')], target: [] },
    },
  }),
}))

vi.mock('@/components/shared/holds', () => ({
  Holds: ({ kind }: { kind: string }) => <span>{kind}</span>,
}))
vi.mock('@/hooks/use-pick', () => ({ usePick: () => ({ pick: undefined, toggle: () => {} }) }))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))

afterEach(cleanup)

describe('LinesBlock', () => {
  const show = (side: 'protect' | 'target') =>
    render(
      <LinesBlock
        side={side}
        slugs={{ team: 'a', opponent: 'b' }}
        names={{ team: 'Alpha', opponent: 'Beta' }}
        window="2026"
        gone={[]}
      />,
    )

  it('shows protect with its counts and pool, badging only the likeliest instead', () => {
    show('protect')
    expect(screen.getByText('Azir')).toBeTruthy()
    expect(screen.getByText(/3\/4/)).toBeTruthy()
    expect(screen.getByText(/In Faker's pool/)).toBeTruthy()
    expect(screen.getByText(/Likeliest instead: Ahri, Orianna, Syndra/)).toBeTruthy()
    expect(screen.getAllByText('instead_in_list')).toHaveLength(1)
  })

  it('says why the other side has no list', () => {
    show('target')
    expect(screen.getByText(/Under 2 meetings/)).toBeTruthy()
  })
})
