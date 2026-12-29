import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LinesBlock } from '@/components/matchup/lines-block'

type LinkProps = { to: string; children: ReactNode }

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
vi.mock('@/hooks/use-teams', () => ({ usePageSearch: () => ({}) }))
vi.mock('@/hooks/use-links', () => ({
  useLinks: (of: string) => ({ champion: (name: string) => ({ to: `/teams/${of}/${name}` }) }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: LinkProps) => <a href={to}>{children}</a>,
}))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))

afterEach(cleanup)

describe('LinesBlock', () => {
  it('shows protect with its counts and pool, badging only the likeliest instead', () => {
    render(
      <LinesBlock
        slugs={{ team: 'a', opponent: 'b' }}
        names={{ team: 'Alpha', opponent: 'Beta' }}
        window="2026"
        gone={[]}
      />,
    )
    expect(screen.getByRole('link', { name: 'Azir' }).getAttribute('href')).toBe('/teams/a/Azir')
    expect(screen.getByText(/3\/4/)).toBeTruthy()
    expect(screen.getByText(/In Faker's pool/)).toBeTruthy()
    expect(screen.getByText(/Likeliest instead: Ahri, Orianna, Syndra/)).toBeTruthy()
    expect(screen.getByText(/Under 2 meetings/)).toBeTruthy()
    expect(screen.getAllByText('instead_in_list')).toHaveLength(1)
  })
})
