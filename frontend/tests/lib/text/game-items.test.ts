import { describe, expect, it } from 'vitest'
import type { HistoryOut } from '@/api/generated'
import { gameItems } from '@/lib/text/game-items'

const game = (number: number, won: boolean) => ({ number, won, date: '2026-03-05' })

describe('gameItems', () => {
  it('lists every game of every series with the opponent name', () => {
    const h = {
      matches: [{ key: 'k1', opponent: 'lyon', games: [game(1, true), game(2, false)] }],
    } as unknown as HistoryOut
    expect(gameItems(h, () => 'LYON')).toEqual([
      { id: 'k1:1', label: '2026-03-05 vs LYON, game 1, won' },
      { id: 'k1:2', label: '2026-03-05 vs LYON, game 2, lost' },
    ])
  })
})
