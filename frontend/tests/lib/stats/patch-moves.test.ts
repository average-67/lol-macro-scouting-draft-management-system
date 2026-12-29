import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { patchMoves } from '@/lib/stats/patch-moves'

const series = (patch: string, ...picks: string[][]) =>
  ({ games: picks.map((p) => ({ patch, picks: p })) }) as unknown as HistorySeries

it('compares the latest patch with the one before, the widest move first', () => {
  const moves = patchMoves([
    series('16.20', ['Ahri', 'Vi'], ['Ahri']),
    series('16.17', ['Vi'], ['Jax'], ['Vi'], ['Vi']),
    series('16.10', ['Zed']),
  ])
  expect([moves?.now, moves?.before]).toEqual(['16.20', '16.17'])
  expect(moves?.champions).toEqual([
    { champion: 'Ahri', a: { count: 2, total: 2 }, b: { count: 0, total: 4 } },
    { champion: 'Vi', a: { count: 1, total: 2 }, b: { count: 3, total: 4 } },
    { champion: 'Jax', a: { count: 0, total: 2 }, b: { count: 1, total: 4 } },
  ])
})

it('has nothing to compare on one patch', () => {
  expect(patchMoves([series('16.20', ['Ahri'])])).toBeUndefined()
})
