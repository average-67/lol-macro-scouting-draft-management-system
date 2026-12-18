import { describe, expect, it } from 'vitest'
import { areaOf, areaParts } from './areas'

describe('areaParts', () => {
  it('gives a cell inside one area all of its square, at grids 20, 10 and 5', () => {
    expect(areaParts(0.025, 0.975, 20).base).toBeCloseTo(1)
    expect(areaParts(0.45, 0.45, 10).mid).toBeCloseTo(1)
    expect(areaParts(0.5, 0.5, 5).mid).toBeCloseTo(1)
  })

  it('splits a cell across a band edge between its two areas', () => {
    const parts = areaParts(0.85, 0.25, 10)
    expect(parts.base).toBeCloseTo(0.5)
    expect(parts.bot).toBeCloseTo(0.5)
  })

  it('splits a large cell by the part of its square in each area', () => {
    const parts = areaParts(0.3, 0.3, 5)
    expect(parts.top).toBeCloseTo(0.36)
    expect(parts.jungle).toBeCloseTo(0.64)
    expect(Object.values(parts).reduce((a, b) => a + b, 0)).toBeCloseTo(1)
  })
})

describe('areaOf', () => {
  it('names the area that holds most of the cell', () => {
    expect(areaOf(0.3, 0.3, 5)).toBe('jungle')
    expect(areaOf(0.025, 0.975, 20)).toBe('base')
  })
})
