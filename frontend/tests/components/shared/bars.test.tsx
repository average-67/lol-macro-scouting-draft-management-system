import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Rate } from '@/api/generated'
import { BarList } from '@/components/shared/bars'

const rate = (x: number, n: number) =>
  ({ x, n, unit: 'games', low: null, high: null, thin: n < 8 }) as Rate

const fills = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('.bar-fill')].map((el) => el.style)

describe('BarList', () => {
  it('paints the chosen tone', () => {
    const { container } = render(
      <BarList tone="chart-3" items={[{ key: 'a', label: 'Blue side', rate: rate(3, 10) }]} />,
    )
    expect(fills(container)[0].background).toContain('var(--chart-3)')
  })

  it('hatches a thin rate in chart-3 at full opacity', () => {
    const { container } = render(
      <BarList items={[{ key: 'a', label: 'Blue side', rate: rate(2, 5) }]} />,
    )
    const [fill] = fills(container)
    expect(fill.background).toContain('repeating-linear-gradient(45deg, var(--chart-3)')
    expect(fill.opacity).toBe('')
    expect(container.querySelector('[class*="opacity-"]')).toBeNull()
  })

  it('reads x/n games, shows each sub and the league legend, and wraps the label', () => {
    const { container } = render(
      <BarList
        items={[
          {
            key: 'a',
            label: 'Bot lane, inhibitor turret',
            rate: rate(3, 10),
            ref: 40,
            sub: <span>won 2/3</span>,
          },
        ]}
      />,
    )
    expect(container.querySelector('li')?.textContent).toMatch(/\d+\/\d+ games/)
    expect(screen.getByText('won 2/3')).toBeTruthy()
    expect(screen.getByText('League')).toBeTruthy()
    expect(screen.getByText('Bot lane, inhibitor turret').className).not.toMatch(/truncate/)
    expect(container.querySelector('.truncate')).toBeNull()
  })
})
