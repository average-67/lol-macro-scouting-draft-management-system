import { describe, expect, it } from 'vitest'
import type { HistoryOut } from '@/api/generated'
import { earlyText, gameItems } from '@/lib/text/game-items'

const game = (number: number, won: boolean, early: unknown[] = []) => ({
  number,
  won,
  date: '2026-03-05',
  early,
})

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

describe('earlyText', () => {
  it('shows the record before the game and what happened', () => {
    const e = { first: 'herald', before: { count: 3, total: 9 }, happened: true } as const
    expect(earlyText(e)).toBe('herald first in 3 of 9 games before, taken here')
    expect(earlyText({ ...e, before: { count: 0, total: 0 }, happened: false })).toBe(
      'herald no games before, not here',
    )
  })

  it('adds the early plan to a game line', () => {
    const early = [{ first: 'dragon', before: { count: 5, total: 10 }, happened: false }]
    const h = {
      matches: [{ key: 'k', opponent: 'x', games: [game(1, true, early)] }],
    } as unknown as HistoryOut
    expect(gameItems(h)[0].label).toBe(
      '2026-03-05 vs x, game 1, won; early plan: dragon first in 5 of 10 games before, not here',
    )
  })
})
