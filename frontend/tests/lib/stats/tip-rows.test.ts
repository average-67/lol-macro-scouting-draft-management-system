import { expect, it } from 'vitest'
import { clockRow, rankRow, shareRow } from '@/lib/stats/tip-rows'

it('writes a row for a share, a clock time and a rank', () => {
  expect(shareRow('Won', { count: 3, total: 4 })).toMatchObject({
    value: '75%',
    note: '3/4 games',
    few: true,
  })
  expect(shareRow('Won', { count: 0, total: 0 })).toMatchObject({
    value: undefined,
    note: 'no games',
  })
  expect(clockRow('Usually at', 845, 875)).toEqual({
    name: 'Usually at',
    value: '14:05',
    note: 'league 14:35',
  })
  expect(clockRow('Usually at', 845, null).note).toBeUndefined()
  expect(rankRow({ rank: 3, ranked: 52 }).value).toBe('3/52')
})
