import { expect, it } from 'vitest'
import type { HistoryGame, HistorySeries } from '@/api/generated'
import { firstPicks } from '@/lib/draft/first-picks'

const game = (game_number: number, picks: string[], players: string[]) =>
  ({ game_number, picks, players }) as HistoryGame
const series = (key: string, games: HistoryGame[]) => ({ key, games }) as HistorySeries

const old = (n: number) =>
  series(
    'old',
    Array.from({ length: n }, (_, i) => game(i + 1, ['Ahri', 'Jinx'], ['Mid', i ? 'Bot' : 'Sub'])),
  )

it('marks a champion new to a player with 20 or more earlier games', () => {
  const now = series('now', [
    game(1, ['Ahri', 'Jinx'], ['Mid', 'Bot']),
    game(2, ['Vex', 'Corki'], ['Mid', 'Bot']),
  ])
  const later = series('later', [game(1, ['Vex'], ['Mid'])])
  expect([...firstPicks([later, now, old(20)], 'now')]).toEqual([
    ['2|Vex', { player: 'Mid', before: 21 }],
    ['2|Corki', { player: 'Bot', before: 20 }],
  ])
})

it('says nothing with fewer games, an unknown player or an unknown series', () => {
  const now = series('now', [game(1, ['Vex', 'Corki'], ['Mid', ''])])
  expect(firstPicks([now, old(19)], 'now').size).toBe(0)
  expect(firstPicks([now], 'gone').size).toBe(0)
})

it('says nothing when an unnamed player had the champion before', () => {
  const now = series('now', [game(2, ['Vex'], ['Mid'])])
  const unnamed = series('unnamed', [game(1, ['Vex'], [''])])
  expect(firstPicks([now, unnamed, old(20)], 'now').size).toBe(0)
})
