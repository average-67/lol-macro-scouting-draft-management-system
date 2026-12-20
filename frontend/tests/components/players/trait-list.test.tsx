import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Trait } from '@/api/generated'
import { rankPos, TraitList } from '@/components/players/trait-list'

vi.mock('@/components/shared/holds', () => ({
  Holds: ({ kind }: { kind: string }) => <span>holds {kind}</span>,
}))

const trait = (over: Partial<Trait>): Trait => ({
  trait: 'vision_per_min',
  kind: 'trait_vision_per_min',
  value: 1.9,
  league: 1.5,
  rank: 2,
  ranked: 20,
  played: { count: 18, total: 20 },
  ...over,
})

describe('TraitList', () => {
  it('shows value with its games, the role rank, and Holds at the edge only', () => {
    render(
      <TraitList traits={[trait({}), trait({ trait: 'damage_share', rank: 10, value: 0.25 })]} />,
    )
    expect(screen.getByText('1.90 per min (18 of 20 games)')).toBeTruthy()
    expect(screen.getByText('25 % (18 of 20 games)')).toBeTruthy()
    expect(screen.getAllByText(/rank \d+ of 20 in the role/)).toHaveLength(2)
    expect(screen.getAllByText(/^holds /)).toHaveLength(1)
    expect(screen.getByText('holds trait_vision_per_min')).toBeTruthy()
  })
})

describe('rankPos and groups', () => {
  it('places rank 1 at the right end, last at the left, a lone player in the middle', () => {
    expect(rankPos({ rank: 1, ranked: 11 })).toBe(100)
    expect(rankPos({ rank: 11, ranked: 11 })).toBe(0)
    expect(rankPos({ rank: 1, ranked: 1 })).toBe(50)
  })
  it('groups traits as Lane, Vision, Damage and greys the small ones', () => {
    render(
      <TraitList
        traits={[
          trait({ trait: 'cs_diff_10', played: { count: 3, total: 5 } }),
          trait({}),
          trait({ trait: 'damage_share', rank: 10 }),
        ]}
      />,
    )
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Lane',
      'Vision',
      'Damage',
    ])
    expect(screen.getAllByRole('img', { name: /Rank \d+ of 20 in the role/ })).toHaveLength(3)
  })
})
