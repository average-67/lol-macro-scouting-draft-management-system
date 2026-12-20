import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Share } from '@/api/generated'
import { BarList } from '@/components/shared/bars'

const rate = (count: number, total: number): Share => ({ count, total })

const fills = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('.bar-fill')].map((el) => el.style)

describe('BarList', () => {
  it('paints the chosen tone', () => {
    const { container } = render(
      <BarList tone="chart-3" items={[{ key: 'a', label: 'Blue side', rate: rate(3, 10) }]} />,
    )
    expect(fills(container)[0].background).toContain('var(--chart-3)')
  })

  it('hatches a small sample in chart-3 and greys its number', () => {
    const { container } = render(
      <BarList items={[{ key: 'a', label: 'Blue side', rate: rate(2, 5) }]} />,
    )
    const [fill] = fills(container)
    expect(fill.background).toContain('repeating-linear-gradient(45deg, var(--chart-3)')
    expect(fill.opacity).toBe('')
    expect(container.querySelector('.opacity-50')?.textContent).toContain('2 of 5 games')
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
    expect(container.querySelector('li')?.textContent).toMatch(/\d+ of \d+ games/)
    expect(screen.getByText('won 2/3')).toBeTruthy()
    expect(screen.getByText('League')).toBeTruthy()
    expect(screen.getByText('Bot lane, inhibitor turret').className).not.toMatch(/truncate/)
    expect(container.querySelector('.truncate')).toBeNull()
  })
})

describe('BarList icons and picking', () => {
  const items = [
    { key: 'a', label: 'Ahri', icon: <i data-testid="ic" />, share: rate(12, 20) },
    { key: 'b', label: 'Zed', rate: rate(2, 3) },
  ]

  it('reads share as an alias of rate and draws the icon', () => {
    render(<BarList items={items} />)
    expect(screen.getByTestId('ic')).toBeTruthy()
    expect(screen.getByText(/12 of 20 games/)).toBeTruthy()
    expect(screen.getByText(/2 of 3 games/)).toBeTruthy()
  })

  it('makes rows buttons that pick, and marks the highlighted one', () => {
    const onPick = vi.fn()
    render(<BarList items={items} hl="a" onPick={onPick} />)
    expect(screen.getByRole('button', { name: 'Ahri' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Zed' }))
    expect(onPick).toHaveBeenCalledWith('b')
  })
})
