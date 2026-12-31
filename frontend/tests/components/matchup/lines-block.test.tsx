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

vi.mock('@/components/shared/cards/holds', () => ({
  Holds: ({ kind }: { kind: string }) => <span>{kind}</span>,
}))
vi.mock('@/hooks/data/use-teams', async () => ({
  ...(await import('../../helpers/links-mock')).teams,
  usePageSearch: () => ({}),
}))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/address/use-links', async () => (await import('../../helpers/links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)
vi.mock('@/components/shared/pictures/champion-icon', () => ({
  ChampionIcon: ({ name }: { name: string }) => <i>{name}</i>,
}))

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
    expect(screen.getAllByText('Azir')[0]).toBeTruthy()
    expect(screen.getByText(/3\/4/)).toBeTruthy()
    expect(document.body.textContent).toContain("In Faker's pool")
    expect(document.body.textContent).toMatch(/Likeliest instead:.*Ahri.*Orianna.*Syndra/)
    expect(screen.getAllByText('instead_in_list')).toHaveLength(1)
  })

  it('says why the other side has no list', () => {
    show('target')
    expect(screen.getByText(/Under 2 games/)).toBeTruthy()
  })
})
