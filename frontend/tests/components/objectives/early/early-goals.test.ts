import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { latestEarly } from '@/components/objectives/early/early-goals'

const game = (game_number: number, detail = true) => ({
  game_number,
  early: detail ? [{ first: 'dragon', happened: true }] : [],
})

it('takes the latest games with detail, the last game of a series first', () => {
  const matches = [
    { opponent: 'a', games: [game(1, false)] },
    { opponent: 'b', games: [game(1), game(2)] },
    { opponent: 'c', games: [game(1), game(2)] },
  ] as unknown as HistorySeries[]
  expect(latestEarly(matches, 3).map((g) => `${g.opponent}${g.game_number}`)).toEqual([
    'b2',
    'b1',
    'c2',
  ])
})
