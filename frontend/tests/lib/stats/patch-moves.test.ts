import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { patchMoves } from '@/lib/stats/patch-moves'

const series = (patch: string, ...picks: string[][]) =>
  ({ games: picks.map((p) => ({ patch, picks: p })) }) as unknown as HistorySeries

const many = (n: number, ...picks: string[]) => Array.from({ length: n }, () => picks)

it('ranks the widest move first when both patches have 8 games', () => {
  const moves = patchMoves([
    series('16.20', ...many(8, 'Ahri')),
    series('16.17', ...many(4, 'Ahri', 'Vi'), ...many(4, 'Vi')),
  ])
  expect(moves?.ranked).toBe(true)
  expect(moves?.champions.map((c) => c.champion)).toEqual(['Vi', 'Ahri'])
})

it('ranks no move under 8 games, the most picked first', () => {
  const moves = patchMoves([
    series('16.20', ['Ahri', 'Vi'], ['Ahri']),
    series('16.17', ['Vi'], ['Jax'], ['Vi'], ['Vi']),
    series('16.10', ['Zed']),
  ])
  expect([moves?.now, moves?.before]).toEqual(['16.20', '16.17'])
  expect(moves?.ranked).toBe(false)
  expect(moves?.champions).toEqual([
    { champion: 'Vi', a: { count: 1, total: 2 }, b: { count: 3, total: 4 } },
    { champion: 'Ahri', a: { count: 2, total: 2 }, b: { count: 0, total: 4 } },
    { champion: 'Jax', a: { count: 0, total: 2 }, b: { count: 1, total: 4 } },
  ])
})

it('has nothing to compare on one patch', () => {
  expect(patchMoves([series('16.20', ['Ahri'])])).toBeUndefined()
})
