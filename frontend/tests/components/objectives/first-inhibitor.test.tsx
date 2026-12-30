import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { FirstInhibitor } from '@/components/objectives/first-inhibitor'

const s = (count: number, total: number) => ({ count, total })

it('shows the lanes and only the count for a side with few games', () => {
  render(
    <FirstInhibitor
      first={{
        took: s(20, 24),
        lost: s(3, 24),
        clock_s: 1773,
        lost_clock_s: 2002,
        league_clock_s: 1834,
        lanes: [{ lane: 'mid', took: s(12, 20), lost: s(3, 3) }],
      }}
    />,
  )
  expect(screen.getByText('Mid')).toBeTruthy()
  expect(screen.getByText('83%')).toBeTruthy()
  expect(screen.getByText('3/24')).toBeTruthy()
})

it('says so when no inhibitor fell', () => {
  render(
    <FirstInhibitor
      first={{
        took: s(0, 0),
        lost: s(0, 0),
        clock_s: null,
        lost_clock_s: null,
        league_clock_s: 1834,
        lanes: [],
      }}
    />,
  )
  expect(screen.getByText('No inhibitor fell in this window.')).toBeTruthy()
})
