import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { EarlyJungle } from '@/api/generated'
import { EarlyStats } from '@/components/objectives/early/early-jungle'

vi.mock(
  '@/hooks/address/use-links',
  async () => (await import('../../../helpers/links-mock')).links,
)
vi.mock('@tanstack/react-router', async () => (await import('../../../helpers/links-mock')).router)

const compared = (count: number, league: number) => ({
  team: { count, total: 94 },
  league: { count: league, total: 100 },
})

it('leaves out a play that is rare for them and the league', () => {
  const plays = {
    scuttles: compared(50, 50),
    invaded: compared(3, 5),
    lane_swapped: compared(2, 12),
  } as unknown as EarlyJungle
  render(<EarlyStats early={plays} />)
  expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Lane swaps'])
})
