import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { levelPos, LevelTimes } from '@/components/shared/charts/level-times'

vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))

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

it('places faster left of the league, slower right, and stops at the edges', () => {
  expect(levelPos(400, 400)).toBe(50)
  expect(levelPos(384, 400)).toBeCloseTo(25)
  expect(levelPos(416, 400)).toBeCloseTo(75)
  expect(levelPos(900, 400)).toBe(100)
})

it('says faster or slower only with enough games and a league clock', () => {
  render(
    <LevelTimes
      label="Levels"
      rows={[
        { key: 'a', levels: [at(6, 308.5, 313, 22), at(11, 800, null, 22), at(16, 2473, 2226, 5)] },
      ]}
    />,
  )
  expect(screen.getByText('faster').parentElement!.textContent).toBe('-0:04 faster')
  expect(screen.queryByText('slower')).toBeNull()
  expect(document.body.textContent).toContain('league —')
  expect(screen.getByText('5/22 games')).toBeTruthy()
})
