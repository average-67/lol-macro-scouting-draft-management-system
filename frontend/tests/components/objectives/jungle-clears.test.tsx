import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ObjectivesOut } from '@/api/generated'
import { JungleBody } from '@/components/objectives/jungle-body'

vi.mock('@/hooks/use-links', async () => (await import('../links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../links-mock')).router)
vi.mock('@/components/shared/champion-icon', () => ({
  ChampionIcon: () => null,
  TileArt: () => null,
  WideArt: () => null,
}))

afterEach(cleanup)

it('every first clear opens Champions', () => {
  const clears = ['Vi', 'Jarvan IV', 'Nocturne'].map((champion, i) => ({
    champion,
    games: 20 - i,
    median_s: 200 + i,
  }))
  render(<JungleBody o={{ jungle: null, first_clears: clears } as unknown as ObjectivesOut} />)
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(
    clears.map((c) => `/own/champions/${c.champion}`),
  )
})
