import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RepeatsList } from '@/components/start/repeats'
import { leaguesOf } from '@/components/start/league-presence'
import type { HabitsOut } from '@/api/generated'

vi.mock('@/components/shared/pick-icon', () => ({ PickIcon: () => null }))
vi.mock('@/hooks/use-history-games', () => ({
  useHistoryGames: () => ({ key: 'k', load: async () => [] }),
}))

const r = (champion: string, count: number) => ({
  champion,
  kind: 'pick' as const,
  rate: { count, total: 20 },
  league: { count: 100, total: 1000 },
})

describe('Start', () => {
  it('shows the first four repeats of a kind with x of n', () => {
    const names = ['Ahri', 'Jax', 'Lux', 'Zed', 'Vi']
    const h = {
      window: '2026',
      games: 20,
      repeats: names.map((c, i) => r(c, 12 - i)),
    } as unknown as HabitsOut
    render(<RepeatsList h={h} />)
    const picks = screen.getByRole('list', { name: 'Picks that repeat' })
    expect(within(picks).getAllByRole('listitem')).toHaveLength(4)
    expect(within(picks).getByText('12 of 20')).toBeTruthy()
    expect(within(picks).queryByText('Vi')).toBeNull()
  })
  it('prefers the team leagues and falls back to event slugs', () => {
    const events = [
      { value: 'lec-spring-2026' },
      { value: 'lec-winter-2026' },
      { value: 'lck-cup' },
    ]
    expect(leaguesOf([{ value: 'EMEA Masters' }], events)).toEqual(['EMEA Masters'])
    expect(leaguesOf([], events)).toEqual(['LEC', 'LCK'])
  })
})
