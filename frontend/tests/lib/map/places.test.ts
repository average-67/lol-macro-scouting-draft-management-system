import { expect, it } from 'vitest'
import { riftPlaces, spacedOut } from '@/lib/map/places'
import { landmarkAt } from '@/lib/map/rift'

const DRAGON = { u: 0.666, v: 0.7 }
const BARON = { u: 0.342, v: 0.299 }
const spot = (id: number, at: { u: number; v: number }, count: number) => ({ id, ...at, count })

it('names a place after the nearest landmark, and says whose camp it is', () => {
  expect(landmarkAt(DRAGON.u, DRAGON.v)).toBe('Dragon')
  expect(landmarkAt(0.46, 0.63)).toBe('Their raptors')
  expect(landmarkAt(0.54, 0.365)).toBe('Enemy raptors')
  expect(landmarkAt(0.71, 0.65)).toBe('Bottom river')
  expect(landmarkAt(0.08, 0.3)).toBe('Their top turret')
})

it('adds the cells of one place, out of all cells, beside the league', () => {
  const cells = [spot(1, DRAGON, 2), spot(2, { ...DRAGON, u: 0.67 }, 4), spot(3, BARON, 4)]
  const [first, second] = riftPlaces(cells, [spot(1, DRAGON, 1), spot(3, BARON, 3)])
  expect(first).toMatchObject({
    name: 'Dragon',
    share: { count: 6, total: 10 },
    league: { count: 1, total: 4 },
    top: { id: 2 },
  })
  expect(second).toMatchObject({ name: 'Baron', share: { count: 4, total: 10 } })
})

it('keeps the whole as the total when only an area is listed', () => {
  const cells = [spot(1, DRAGON, 6), spot(3, BARON, 4)]
  expect(riftPlaces(cells, [], (c) => c.id === 3).map((p) => p.share)).toEqual([
    { count: 4, total: 10 },
  ])
})

it('leaves out a place too near a stronger one on a small map', () => {
  const near = { u: DRAGON.u + 0.1, v: DRAGON.v + 0.1 }
  const places = riftPlaces([spot(1, DRAGON, 6), spot(2, near, 5), spot(3, BARON, 4)])
  expect(places).toHaveLength(3)
  expect(spacedOut(places, 0.18).map((p) => p.name)).toEqual(['Dragon', 'Baron'])
})
