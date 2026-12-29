import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { BusiestCells } from '@/components/map/vision-areas'

const cell = (id: number) => ({ id, u: 0.5, v: 0.5, count: 4, perGame: 0.4 })
const show = (pinned: number | null) =>
  render(
    <BusiestCells
      cells={[cell(1), cell(2)]}
      league={new Map([[1, { ...cell(1), perGame: 0.25 }]])}
      games={10}
      grid={24}
      noun="control wards"
      area={null}
      pinned={pinned}
      hover={null}
      onHover={() => {}}
      onPin={() => {}}
    />,
  )

afterEach(cleanup)

it('says when the pinned cell holds nothing of theirs', () => {
  show(9)
  expect(screen.getByText(/The pinned cell holds none of their control wards here/)).toBeTruthy()
  cleanup()
  show(2)
  expect(screen.getByText(/Pinned cell only/)).toBeTruthy()
  cleanup()
  show(null)
  expect(screen.getByText(/Point at a row/)).toBeTruthy()
})

it('puts the league under the number of the team', () => {
  show(2)
  const [head, first, second] = screen.getAllByRole('row')
  expect(head.textContent).toBe('AreaCell, % across and downA game')
  expect(first.textContent).toContain('0.40league 0.25')
  expect(second.textContent).toContain('0.40no league spots')
  expect(
    screen.getAllByRole('button', { name: /^Pin the/ }).map((b) => b.getAttribute('aria-pressed')),
  ).toEqual(['false', 'true'])
})
