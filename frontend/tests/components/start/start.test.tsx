import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RepeatedBans } from '@/components/start/repeats'
import { leaguesOf } from '@/components/champions/league-presence'
import type { HabitsOut } from '@/api/generated'

vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/pictures/champion-icon', () => ({ LoadingArt: () => null }))
vi.mock('@/hooks/address/use-links', async () => (await import('../../helpers/links-mock')).links)
vi.mock('@tanstack/react-router', async () => (await import('../../helpers/links-mock')).router)

const r = (champion: string, count: number) => ({
  champion,
  kind: 'ban' as const,
  rate: { count, total: 20 },
  league: { count: 100, total: 1000 },
})

describe('Start', () => {
  it('shows the five bans that repeat most with x of n', () => {
    const names = ['Ahri', 'Jax', 'Lux', 'Zed', 'Vi', 'Jinx']
    const h = {
      window: '2026',
      games: 20,
      repeats: names.map((c, i) => r(c, 12 - i)),
    } as unknown as HabitsOut
    render(<RepeatedBans h={h} />)
    const bans = screen.getByRole('list', { name: 'Bans that repeat' })
    expect(within(bans).getAllByRole('listitem')).toHaveLength(5)
    expect(within(bans).getByText('60%').getAttribute('data-count')).toBe('12/20 games')
    expect(within(bans).queryByText('Jinx')).toBeNull()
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
