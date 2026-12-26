import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Share } from '@/api/generated'
import { TeamKpis } from '@/components/page-head/team-kpis'

const rate = (count: number, total: number): Share => ({ count, total })

const habits = vi.hoisted(() => vi.fn())

vi.mock('@/api/generated', () => ({ useHabits: habits }))

it('reads the record of the window it is given as x/n, with no side or game cut', () => {
  habits.mockReturnValue({
    data: {
      status: 200,
      data: {
        record: {
          games: rate(12, 20),
          blue: rate(7, 10),
          red: rate(0, 0),
          league_blue: rate(52, 100),
        },
      },
    },
  })
  render(<TeamKpis team="cloud9-kia" window="2026" />)
  expect(habits).toHaveBeenCalledWith('cloud9-kia', { window: '2026' })
  const won = screen.getByText('Games won').parentElement!
  expect(won.querySelector('dd')?.textContent).toBe('12 of 20')
  expect(screen.getByText('Won on blue').parentElement?.textContent).toContain('7 of 10')
  expect(screen.getByText('Won on red').parentElement?.textContent).toContain('none in this window')
  expect(screen.getByText('League 52 of 100')).toBeTruthy()
})

it('follows a side cut: asks for it and shows only the tiles with games', () => {
  habits.mockReturnValue({
    data: {
      status: 200,
      data: { record: { games: rate(7, 10), blue: rate(7, 10), red: rate(0, 0) } },
    },
  })
  render(<TeamKpis team="cloud9-kia" window="2026" side="blue" />)
  expect(habits).toHaveBeenLastCalledWith('cloud9-kia', {
    window: '2026',
    side: 'blue',
    game_number: undefined,
  })
  expect(screen.getByText('Won on blue').parentElement?.textContent).toContain('7 of 10')
  expect(screen.queryByText('Won on red')).toBeNull()
})

it('dims the figures while the new window loads', () => {
  habits.mockReturnValue({
    data: {
      status: 200,
      data: { record: { games: rate(12, 20), blue: rate(7, 10), red: rate(5, 10) } },
    },
    isPlaceholderData: true,
  })
  render(<TeamKpis team="cloud9" window="2025" />)
  const dl = screen.getByText('Games won').closest('dl')
  expect(dl?.getAttribute('aria-busy')).toBe('true')
  expect(dl?.className).toContain('opacity-50')
})
