import { cleanup, render, screen } from '@testing-library/react'
import { Skull } from 'lucide-react'
import type { ReactElement } from 'react'
import { afterEach, expect, it } from 'vitest'
import { BusiestCells } from '@/components/map/vision/vision-areas'
import { KINDS } from '@/components/map/vision/vision-data'
import { Glyph } from '@/components/shared/pictures/glyph'

const cell = (id: number) => ({ id, u: 0.5, v: 0.5, count: 4, perGame: 0.4, games: 10 })
const show = (pinned: number | null, kind = KINDS[0]!) =>
  render(
    <BusiestCells
      cells={[cell(1), cell(2)]}
      league={new Map([[1, { ...cell(1), perGame: 0.25 }]])}
      games={10}
      grid={24}
      kind={kind}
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
  expect(screen.getByText(/The pinned place holds none of their control wards here/)).toBeTruthy()
  cleanup()
  show(2)
  expect(screen.getByText(/Pinned place only/)).toBeTruthy()
  cleanup()
  show(null)
  expect(screen.getByText(/Point at a place/)).toBeTruthy()
})

it('puts the league beside the number of the team', () => {
  show(2)
  const places = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-pressed'))
  expect(places[0].textContent).toMatch(/0\.40.*0\.25/)
  expect(places[1].textContent).toMatch(/0\.40$/)
  expect(places.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true'])
})

const drawn = (icon: ReactElement) => {
  const inside = render(icon).container.querySelector('svg')!.innerHTML
  cleanup()
  return inside
}

it.each([
  { value: 'wards', icon: <Glyph name="ward" /> },
  { value: 'kills', icon: <Glyph name="sword" /> },
  { value: 'deaths', icon: <Skull /> },
])('marks the places of $value with their own icon', ({ value, icon }) => {
  const own = drawn(icon)
  show(
    null,
    KINDS.find((k) => k.value === value),
  )
  const places = screen.getAllByRole('listitem')
  expect(places.map((place) => place.querySelector('svg')?.innerHTML)).toEqual([own, own])
})
