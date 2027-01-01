import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Trait } from '@/api/generated'
import { TraitList } from '@/components/players/trait-list'

vi.mock('@/components/shared/cards/holds', () => ({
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
    expect(screen.getByText('1.90')).toBeTruthy()
    expect(screen.getByText('25%')).toBeTruthy()
    expect(screen.getAllByText('18/20 games')).toHaveLength(2)
    expect(screen.getByText('#2/20')).toBeTruthy()
    expect(screen.getAllByText(/^holds /)).toHaveLength(1)
    expect(screen.getByText('holds trait_vision_per_min')).toBeTruthy()
  })
})

describe('bars and groups', () => {
  const barOf = (name: string) =>
    screen.getByLabelText(name).querySelector<HTMLElement>('.bar-fill')!
  it('draws the gap to the league, or to even for a lead, not the rank', () => {
    render(
      <TraitList
        traits={[
          trait({ value: 1.2, rank: 1 }),
          trait({ trait: 'damage_share', value: 0.3, league: 0.2, rank: 20 }),
          trait({ trait: 'cs_diff_10', value: -0.1, rank: 1 }),
          trait({ trait: 'gold_diff_10', value: 400, rank: 20 }),
        ]}
      />,
    )
    expect(barOf('Vision score a minute').className).toContain('right-1/2')
    expect(barOf('Share of team damage').className).toContain('left-1/2')
    expect(barOf('Creeps lead at 10:00').className).toContain('right-1/2')
    expect(barOf('Creeps lead at 10:00').style.width).toBe('1%')
    expect(barOf('Gold lead at 10:00').className).toContain('left-1/2')
  })
  it('puts a lead in its row and minute, and greys a small sample', () => {
    render(
      <TraitList
        traits={[trait({ trait: 'xp_diff_10', value: 1120, played: { count: 3, total: 5 } })]}
      />,
    )
    const strip = screen.getByLabelText('Experience lead at 10:00')
    expect(strip.parentElement!.className).toContain('text-muted-foreground')
    expect(strip.parentElement!.textContent).toContain('+1,120')
  })
})
