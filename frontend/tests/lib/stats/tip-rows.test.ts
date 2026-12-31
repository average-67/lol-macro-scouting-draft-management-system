import { expect, it } from 'vitest'
import { clockRow, firstCard, rankRow } from '@/lib/stats/tip-rows'

it('writes a row for a clock time and a rank', () => {
  expect(clockRow('Usually at', 845, 875)).toEqual({
    name: 'Usually at',
    value: '14:05',
    league: { value: '14:35' },
  })
  expect(clockRow('Usually at', 845, null).league).toBeUndefined()
  expect(rankRow({ rank: 3, ranked: 52 }).value).toBe('3/52')
})

it('writes the league of a first objective with its games', () => {
  const side = { count: 40, total: 80 }
  const card = firstCard('First turret', {
    took: { count: 7, total: 10 },
    league: { share: 0.5, blue: side, red: side, their_blue: 1, their_red: 1 },
    clock_s: null,
    league_clock_s: null,
  })
  expect(card.league).toEqual({ value: '50%', count: '160 games' })
})
