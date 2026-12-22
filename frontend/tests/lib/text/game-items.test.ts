import { expect, it } from 'vitest'
import type { HistoryOut } from '@/api/generated'
import { gameItems } from '@/lib/text/game-items'

it('lists every game of every series with its result and picks', () => {
  const game = (game_number: number, won: boolean) => ({
    game_number,
    won,
    patch: '16.4',
    picks: ['Ahri', 'Jinx'],
  })
  const h = {
    matches: [
      { key: 'k1', date: '2026-03-05', opponent: 'lyon', games: [game(1, true), game(2, false)] },
    ],
  } as unknown as HistoryOut
  expect(gameItems(h).map((g) => [g.id, g.opponent, g.won, g.label])).toEqual([
    ['k1:1', 'lyon', true, 'Game 1, won, patch 16.4: Ahri, Jinx'],
    ['k1:2', 'lyon', false, 'Game 2, lost, patch 16.4: Ahri, Jinx'],
  ])
})
