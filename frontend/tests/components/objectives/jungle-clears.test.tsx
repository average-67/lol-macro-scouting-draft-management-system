import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ObjectivesOut } from '@/api/generated'
import { JungleBody } from '@/components/objectives/jungle-body'

vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/components/shared/champion-icon', () => ({
  MAP_IMAGE: '',
  ChampionIcon: () => null,
  TileArt: () => null,
  WideArt: () => null,
}))

afterEach(cleanup)

it('every first clear opens Champions, from its picture and its name', () => {
  const clears = ['Vi', 'Jarvan IV', 'Nocturne'].map((champion, i) => ({
    champion,
    games: 20 - i,
    median_s: 200 + i,
  }))
  render(<JungleBody o={{ jungle: null, first_clears: clears } as unknown as ObjectivesOut} />)
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(
    ['Vi', 'Vi', 'Jarvan IV', 'Jarvan IV', 'Nocturne'].map((c) => `/own/champions/${c}`),
  )
})

it('puts the league of both sides beside the number of the team', () => {
  const jungle = {
    split: 'LCK - Split 3 2025',
    team: { count: 36, total: 96 },
    league: { blue: { count: 60, total: 162 }, red: { count: 3, total: 4 } },
  }
  render(<JungleBody o={{ jungle, first_clears: [] } as unknown as ObjectivesOut} />)
  expect(screen.getAllByText('Bottom half')).toHaveLength(2)
  expect(screen.getByText('60/96 games').closest('dd')?.textContent).toContain(
    'league 63%\u00a0blue',
  )
})

it('names the season with too few known starts to say a half', () => {
  const jungle = {
    split: 'LCK - Split 3 2025',
    team: { count: 3, total: 6 },
    league: { blue: { count: 60, total: 162 }, red: { count: 3, total: 4 } },
  }
  render(<JungleBody o={{ jungle, first_clears: [] } as unknown as ObjectivesOut} />)
  expect(screen.getByText('Season 2025')).toBeTruthy()
})
