import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { championTrend } from '@/lib/stats/player-trend'

const series = (event: string, picked: number, won: number) =>
  ({
    event,
    games: Array.from({ length: 10 }, (_, i) => ({
      picks: [i < picked ? 'Corki' : 'Azir'],
      their_bans: i === 9 ? ['Corki'] : [],
      won: i < won,
    })),
  }) as unknown as HistorySeries

it('follows a champion from the oldest event to the latest', () => {
  const newestFirst = [series('Worlds', 9, 3), series('Summer', 8, 4), series('Spring', 8, 8)]
  const { picked, won, banned } = championTrend(newestFirst, 'Corki')
  expect(picked.map((p) => [p.name, p.share.count])).toEqual([
    ['Spring', 8],
    ['Summer', 8],
    ['Worlds', 9],
  ])
  expect(won.map((p) => p.share)).toEqual([
    { count: 8, total: 8 },
    { count: 4, total: 8 },
    { count: 3, total: 9 },
  ])
  expect(banned.every((p) => p.share.count === 1)).toBe(true)
})
