import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { isSmall, GREY_UNDER, pct, xOfN } from '@/lib/stats/shapes'
import { PairedBars } from '@/components/viz/paired-bars'
import { RankedList } from '@/components/viz/ranked-list'
import { Waffle } from '@/components/viz/waffle'

const s = (count: number, total: number) => ({ count, total })

describe('format', () => {
  it('prints x of n and flags small samples', () => {
    expect(xOfN(s(12, 20))).toBe('12 of 20 games')
    expect(isSmall(s(1, GREY_UNDER - 1))).toBe(true)
    expect(isSmall(s(1, GREY_UNDER))).toBe(false)
    expect(pct(s(1, 0))).toBe(0)
  })
})

describe('RankedList', () => {
  it('shows sample, league, tags and greys small totals', () => {
    render(
      <RankedList
        label="Bans"
        items={[
          { key: 'a', label: 'Ahri', share: s(12, 20), league: s(30, 100), tags: ['mid', 'flex'] },
          { key: 'b', label: 'Zed', share: s(2, 3) },
        ]}
      />,
    )
    expect(screen.getByText(/12 of 20 games \(60%\)/)).toBeTruthy()
    expect(screen.getByText(/League .*\(30%\)/)).toBeTruthy()
    expect(screen.getByText('mid · flex')).toBeTruthy()
    const items = screen.getAllByRole('listitem')
    expect(items[0].hasAttribute('data-small')).toBe(false)
    expect(items[1].hasAttribute('data-small')).toBe(true)
  })
})

describe('PairedBars', () => {
  it('shows with and without samples', () => {
    render(
      <PairedBars
        label="Ban impact"
        rows={[{ key: 'a', label: 'Ahri banned', with: s(3, 4), without: s(10, 16) }]}
      />,
    )
    expect(screen.getByText(/^3 of 4 games$/)).toBeTruthy()
    expect(screen.getByText(/10 of 16 games \(63%\)/)).toBeTruthy()
  })
})

describe('Waffle', () => {
  it('fills x of n squares', () => {
    const { container } = render(<Waffle label="Won" share={s(3, 5)} />)
    expect(container.querySelectorAll('[data-filled]')).toHaveLength(3)
    expect(screen.getByRole('img', { name: 'Won: 3 of 5 games' })).toBeTruthy()
    expect(container.firstElementChild?.className).toContain('text-muted-foreground')
  })
})
