import { describe, expect, it } from 'vitest'
import { drawn } from './map-explorer'

describe('drawn', () => {
  it('keeps rows with 8+ spots and their coordinates', () => {
    const layer = { columns: ['cell', 'side', 'count'], names: { side: ['blue', 'red'] }, grid: 5, rows: [[0, 0, 9], [1, 1, 7], [2, 0, 8]], u: [0.1, 0.2, 0.3], v: [0.4, 0.5, 0.6] }
    expect(drawn(layer)).toMatchObject({ rows: [[0, 0, 9], [2, 0, 8]], u: [0.1, 0.3], v: [0.4, 0.6] })
  })
})
