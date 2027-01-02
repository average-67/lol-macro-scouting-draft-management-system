import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { EarlyJungle, LaneKills } from '@/api/generated'
import { JunglerKills } from '@/components/objectives/early/jungler-kills'

const layer = (rows: number[][]) => ({
  grid: 10,
  columns: ['cell', 'side', 'count'],
  names: { side: ['blue', 'red'] },
  rows,
  u: rows.map(([c]) => ((c % 10) + 0.5) / 10),
  v: rows.map(([c]) => (Math.floor(c / 10) + 0.5) / 10),
})

vi.mock('@/components/map/heat/heat-layer', () => ({ HeatLayer: () => null }))
vi.mock('@/hooks/data/use-teams', () => ({
  usePageSearch: () => ({ window: 'season' }),
  useRouteTeam: () => 'alpha',
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useMaps: () => ({
    data: {
      status: 200,
      data: {
        team: layer([
          [88, 0, 25],
          [45, 1, 25],
        ]),
        league: layer([[88, 0, 42]]),
        team_games: 20,
        league_games: 40,
        team_side_games: { blue: 10, red: 10 },
        league_side_games: { blue: 20, red: 20 },
      },
    },
  }),
}))

const kills = (lane: LaneKills['lane'], count: number, total = 50) =>
  ({
    lane,
    kills: { team: { count, total }, league: { count: 42, total: 100 } },
  }) as LaneKills
const early = (...jungler_kills: LaneKills[]) =>
  ({ games: 20, jungler_kills }) as unknown as EarlyJungle

const parts = () =>
  within(screen.getByRole('list', { name: 'Parts of the map' })).getAllByRole('listitem')

it('lists each part of the map with the league and the sample', () => {
  render(<JunglerKills early={early(kills('bot', 20), kills(null, 30))} />)
  const [first, second] = parts()
  expect(first.textContent).toContain('River and jungle')
  expect(first.textContent).toContain('60%')
  expect(second.textContent).toContain('Bot lane')
  expect(second.textContent).toContain('40%')
  expect(screen.getByText(/2.5 a game/)).toBeTruthy()
})

it('says so when the jungler had no early kill', () => {
  render(<JunglerKills early={early(kills('bot', 0, 0))} />)
  expect(screen.getByText('No early kill with the jungler in this window.')).toBeTruthy()
})

it('marks the places of the part under the pointer alone', () => {
  const { container } = render(<JunglerKills early={early(kills('bot', 25), kills(null, 25))} />)
  const marks = () => container.querySelectorAll('[aria-hidden].place-items-center')
  expect(marks()).toHaveLength(2)
  fireEvent.mouseEnter(parts()[0])
  expect(marks()).toHaveLength(1)
})
