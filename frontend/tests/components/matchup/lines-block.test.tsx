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
vi.mock('@/hooks/use-teams', async () => ({
  ...(await import('../links-mock')).teams,
  usePageSearch: () => ({}),
}))
vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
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
    expect(screen.getByRole('link', { name: 'Azir' }).getAttribute('href')).toBe(
      '/a/champions/Azir',
    )
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
    expect(href('Faker')).toBe('/a/players/Faker')
    expect(href('Orianna')).toBe('/a/champions/Orianna')
    expect(href('a')).toBe('/a')
    expect(screen.getByText(/3\/4/)).toBeTruthy()
    expect(document.body.textContent).toContain("In Faker's pool")
    expect(document.body.textContent).toContain('Likeliest instead: Ahri, Orianna, Syndra')
    expect(screen.getByText(/Under 2 meetings/)).toBeTruthy()
    expect(screen.getAllByText('instead_in_list')).toHaveLength(1)
  })
})
