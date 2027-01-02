import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MapOut } from '@/api/generated'
import { KINDS } from '@/components/map/vision/vision-data'
import { VisionMap } from '@/components/map/vision/vision-map'

const search = vi.hoisted(() => ({ now: {} as Record<string, string> }))
vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)
vi.mock('@/hooks/data/use-teams', () => ({ usePageSearch: () => search.now }))
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

afterEach(() => {
  cleanup()
  search.now = {}
})

const layer = (rows: number[][]) => ({
  columns: ['cell', 'side', 'count'],
  names: { side: ['blue', 'red'] },
  grid: 10,
  rows,
  u: [0.67, 0.34],
  v: [0.7, 0.3],
})
const answer = {
  team: layer([
    [1, 0, 6],
    [2, 1, 2],
  ]),
  league: layer([
    [1, 0, 10],
    [2, 1, 30],
  ]),
  team_games: 4,
  league_games: 20,
  team_side_games: { blue: 2, red: 2 },
  league_side_games: { blue: 10, red: 10 },
  phases: [],
} as unknown as MapOut

const show = () => render(<VisionMap m={answer} kind={KINDS[0]!} side="all" mark="ward" />)
const places = () => within(screen.getByRole('list', { name: 'Places' })).getAllByRole('listitem')

it('lists the places of the map with their share, the league and the number a game', () => {
  show()
  const [dragon, baron] = places().map((p) => p.textContent)
  expect(dragon).toMatch(/Dragon.*75%.*25%.*1\.50 a game, 4 games/)
  expect(baron).toMatch(/Baron.*25%.*75%/)
})

it('marks the same places on the map', () => {
  const { container } = show()
  const marks = [...container.querySelectorAll('[aria-hidden].bg-primary')]
  expect(marks.map((m) => m.textContent).filter(Boolean)).toEqual(['25%', '75%'])
})

it('lists only the chosen area, and lights the pinned place', () => {
  search.now = { area: 'jungle', cell: '1' }
  show()
  expect(places().map((p) => within(p).getByRole('button').getAttribute('aria-pressed'))).toContain(
    'true',
  )
})
