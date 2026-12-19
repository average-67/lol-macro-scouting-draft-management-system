import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rate } from '@/api/generated'
import { Kpi } from '@/components/shared/viz'

const rate = (x: number, n: number, unit = 'games') =>
  ({ x, n, unit, low: null, high: null, thin: n < 8 }) as Rate

describe('Kpi', () => {
  it('shows its note as text, with no Hint button', () => {
    render(<Kpi label="First blood" rate={rate(6, 12)} note="12 pro games" />)
    expect(screen.getByText('12 pro games').closest('.sr-only')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('marks the league in the foreground colour', () => {
    const { container } = render(<Kpi label="First blood" rate={rate(6, 12)} leaguePct={40} />)
    const tick = container.querySelector<HTMLElement>('[style*="left: 40%"]')
    expect(tick?.classList.contains('bg-foreground')).toBe(true)
    expect(container.querySelector('.bg-brand')).toBeNull()
    expect(container.textContent).toContain('vs league 40%')
  })

  it('spells out the unit and keeps the few-games line', () => {
    const { container } = render(<Kpi label="Dragons" rate={rate(2, 5, 'teamgames')} />)
    expect(container.textContent).toContain('2/5 team games')
    expect(container.textContent).toContain('Few games: no verdict')
    expect(container.textContent).not.toContain('no verdict.')
  })
})
