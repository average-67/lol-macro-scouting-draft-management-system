import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ObjectivesOut } from '@/api/generated'
import { JungleBody } from '@/components/objectives/jungle-body'

vi.mock('@/hooks/address/use-links', async () => (await import('../../helpers/links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)
vi.mock('@/components/objectives/early/early-jungle', () => ({
  EarlyStats: () => null,
  playsOf: () => [],
}))
vi.mock('@/components/objectives/early/jungler-kills', () => ({ JunglerKills: () => null }))
vi.mock('@/components/objectives/jungler-map', () => ({ JunglerMap: () => null }))
vi.mock('@/components/shared/pictures/champion-icon', () => ({
  MAP_IMAGE: '',
  ChampionIcon: () => null,
  TileArt: () => null,
  WideArt: () => null,
}))

afterEach(cleanup)

it('puts the league of both sides beside the number of the team', () => {
  const jungle = {
    split: 'LCK - Split 3 2025',
    team: { count: 36, total: 96 },
    league: { blue: { count: 60, total: 162 }, red: { count: 3, total: 4 } },
  }
  const early_jungle = { scuttles: { team: { count: 55, total: 100 }, league: null } }
  render(<JungleBody o={{ jungle, early_jungle, first_clears: [] } as unknown as ObjectivesOut} />)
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
  const early_jungle = { scuttles: { team: { count: 0, total: 0 }, league: null } }
  render(<JungleBody o={{ jungle, early_jungle, first_clears: [] } as unknown as ObjectivesOut} />)
  expect(screen.getByText('Season 2025')).toBeTruthy()
})
