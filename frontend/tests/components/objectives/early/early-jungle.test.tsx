import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { EarlyJungle } from '@/api/generated'
import { EarlyStats, LaneKillsBlock } from '@/components/objectives/early/early-jungle'

vi.mock(
  '@/hooks/address/use-links',
  async () => (await import('../../../helpers/links-mock')).links,
)
vi.mock('@tanstack/react-router', async () => (await import('../../../helpers/links-mock')).router)

const early = (count: number, total: number) =>
  ({
    games: 20,
    jungler_kills: [
      { lane: 'bot', kills: { team: { count, total }, league: { count: 42, total: 100 } } },
    ],
  }) as unknown as EarlyJungle

it('puts the league and the sample beside the share of a lane', () => {
  render(<LaneKillsBlock early={early(25, 50)} />)
  const lane = screen.getByRole('listitem')
  expect(lane.textContent).toContain('Bot lane: 50%')
  expect(lane.textContent).toContain('42%')
  expect(lane.dataset.tip).toContain('25/50 early kills')
})

it('says so when the jungler had no early kill', () => {
  render(<LaneKillsBlock early={early(0, 0)} />)
  expect(screen.getByText('No early kill with the jungler in this window.')).toBeTruthy()
})

const compared = (count: number, league: number) => ({
  team: { count, total: 94 },
  league: { count: league, total: 100 },
})

it('writes a play that is rare for them and the league in one line, without a tile', () => {
  const plays = {
    scuttles: compared(50, 50),
    invaded: compared(3, 5),
    lane_swapped: compared(2, 12),
  } as unknown as EarlyJungle
  render(<EarlyStats early={plays} />)
  expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual([
    'Scuttle crabs',
    'Lane swaps',
  ])
  expect(
    screen.getByText(/Rare for them and for the league: invades 3% \(3\/94 games\)\./),
  ).toBeTruthy()
})
