import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { levelPos, LevelTimes } from '@/components/shared/level-times'

vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))

const at = (
  level: number,
  clock_s: number | null,
  league_clock_s: number | null,
  count: number,
) => ({
  level,
  clock_s,
  league_clock_s,
  games: { count, total: 22 },
})

it('places earlier left of the league, later right, and stops at the edges', () => {
  expect(levelPos(400, 400)).toBe(50)
  expect(levelPos(384, 400)).toBeCloseTo(25)
  expect(levelPos(416, 400)).toBeCloseTo(75)
  expect(levelPos(900, 400)).toBe(100)
})

it('says earlier or later only with enough games and a league clock', () => {
  render(
    <LevelTimes
      label="Levels"
      rows={[
        { key: 'a', levels: [at(6, 308.5, 313, 22), at(11, 800, null, 22), at(16, 2473, 2226, 5)] },
      ]}
    />,
  )
  expect(screen.getByText('0:04 earlier')).toBeTruthy()
  expect(screen.queryByText(/later/)).toBeNull()
  expect(screen.getByText('League —,')).toBeTruthy()
  expect(screen.getByText('5 of 22 games')).toBeTruthy()
})
