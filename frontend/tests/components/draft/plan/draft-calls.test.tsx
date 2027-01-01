import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { BucketRow } from '@/api/generated'
import { FearlessStrip } from '@/components/draft/plan/draft-calls'
import { tipAt } from '@/lib/app/tips/tip-target'
import { tipText } from '@/lib/stats/tip'

vi.mock(
  '@/hooks/address/use-links',
  async () => (await import('../../../helpers/links-mock')).links,
)
vi.mock('@tanstack/react-router', async () => (await import('../../../helpers/links-mock')).router)
vi.mock('@/hooks/data/use-teams', async () => (await import('../../../helpers/links-mock')).teams)
vi.mock('@/components/shared/pictures/champion-icon', () => ({ ChampionIcon: () => null }))

const row = {
  champion: 'Yone',
  team: [{ count: 9, total: 19 }],
  league: [{ count: 114, total: 424 }],
} as BucketRow

it('gives both halves of a cell a name of their own', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  render(<FearlessStrip rows={[row]} />)
  const cell = screen.getByRole('cell')
  expect(tipText(tipAt(cell, true)!)).toBe(
    'Taken when open\nYone, game 1\n47%, 9/19 games\nLeague: 27%, 424 games\nNot taken when open: 53%, 10/19 games, league 73%',
  )
  const halves = [...cell.querySelectorAll<HTMLElement>('[data-tip]')]
  expect(halves.map((half) => tipText(tipAt(half)!).split('\n')[0])).toEqual([
    'Taken when open',
    'Not taken when open',
  ])
})
