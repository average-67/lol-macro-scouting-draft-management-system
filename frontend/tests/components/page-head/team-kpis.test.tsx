import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Rate } from '@/api/generated'
import { TeamKpis } from '@/components/page-head/team-kpis'

const rate = (x: number, n: number): Rate => ({
  x,
  n,
  unit: 'games',
  low: null,
  high: null,
  thin: n < 8,
})

const habits = vi.hoisted(() => vi.fn())

vi.mock('@/api/generated', () => ({ useDraftHabits: habits }))

it('reads the record of the window it is given as x/n games, with no side or game cut', () => {
  habits.mockReturnValue({
    data: {
      status: 200,
      data: { record: { games: rate(12, 20), blue: rate(7, 10), red: rate(0, 0) } },
    },
  })
  render(<TeamKpis team="cloud9-kia" window="2026" />)
  expect(habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
  const won = screen.getByText('Games won').parentElement!
  expect(won.querySelector('dd')?.textContent).toBe('12/20 games')
  expect(screen.getByText('Won on blue').parentElement?.textContent).toContain('7/10 games')
  expect(screen.getByText('Won on red').parentElement?.textContent).toContain('none in this window')
})
