import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MatchupOut } from '@/api/generated'
import { ComfortPools } from '@/components/matchup/matchup-blocks'
import { EmptyPoolRow } from '@/components/matchup/player-pools'

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@/hooks/data/use-lineup', async () => (await import('../../helpers/lineup-mock')).everyone)
vi.mock('@/hooks/address/use-links', async () => (await import('../../helpers/links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)
vi.mock('@/hooks/data/use-teams', async () => (await import('../../helpers/links-mock')).teams)
vi.mock('@/components/shared/pictures/champion-icon', () => ({ ChampionIcon: () => null }))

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
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
    expect(href('Ahri')).toBe('/own/champions/Ahri')
    expect(href('Faker')).toBe('/own/players/Faker')
    expect(screen.getByText('1/2 open')).toBeTruthy()
  })

  it('lists the meetings with a ban on the pool as x of n', () => {
    const m = {
      empty_pools: [],
      bans_on_player: [{ player: 'Faker', rate: { count: 9, total: 12 } }],
    } as unknown as MatchupOut
    render(<ComfortPools m={m} team="Alpha" opponent="Beta" slugs={{ team: 'a', opponent: 'b' }} />)
    expect(screen.getByRole('link', { name: 'Faker' }).getAttribute('href')).toBe(
      '/b/players/Faker',
    )
    expect(screen.getByRole('listitem').textContent).toContain('9/12')
    expect(screen.getByText('No player is down to one comfort champion or none.')).toBeTruthy()
  })
})
