import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { KeyFindings } from '@/components/start/repeats'
import { leaguesOf } from '@/components/start/league-presence'
import type { HabitsOut } from '@/api/generated'

vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))

const r = (champion: string, count: number) => ({
  champion,
  kind: 'pick' as const,
  rate: { count, total: 20 },
  league: { count: 100, total: 1000 },
})

describe('Start', () => {
  it('shows the first three repeats with x of n', () => {
    const h = { repeats: [r('Ahri', 12), r('Jax', 9), r('Lux', 6), r('Zed', 5)] } as HabitsOut
    render(<KeyFindings h={h} />)
    expect(screen.getByText('Picks Ahri')).toBeTruthy()
    expect(screen.getByText(/12 of 20 games/)).toBeTruthy()
    expect(screen.queryByText('Picks Zed')).toBeNull()
  })
  it('reads leagues from event slugs', () => {
    expect(
      leaguesOf([{ value: 'lec-spring-2026' }, { value: 'lec-winter-2026' }, { value: 'lck-cup' }]),
    ).toEqual(['LEC', 'LCK'])
  })
})
