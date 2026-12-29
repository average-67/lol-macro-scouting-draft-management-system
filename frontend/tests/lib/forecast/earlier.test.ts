import { expect, it } from 'vitest'
import type { HistoryGame, HistorySeries, HistoryStep } from '@/api/generated'
import { earlier } from '@/lib/forecast/earlier'

const game = (game_number: number, bans: string[], picks: string[]) =>
  ({ game_number, bans, picks, players: picks.map(() => 'Caps') }) as HistoryGame
const series = (key: string, ...games: HistoryGame[]) => ({ key, games }) as HistorySeries
const step = (kind: 'ban' | 'pick') => ({ kind }) as HistoryStep

const matches = [
  series('now', game(1, ['Vi'], ['Ahri']), game(2, ['Azir'], ['Zed'])),
  series('old', game(1, ['Azir'], ['Ahri']), game(2, ['Vi'], ['Orianna'])),
]

it('counts the games before the step, those of the same series too', () => {
  const turn = { game: 2, step: step('ban'), taken: ['Azir'], list: ['Vi'] }
  expect(earlier(matches, 'now', turn, 'G2')).toBe(
    'G2 had banned Azir in 1/3 games before this one; Vi in 2/3.',
  )
})

it('says so when the player had never picked it in 20 or more games', () => {
  const many = Array.from({ length: 25 }, (_, i) => series(`s${i}`, game(1, [], ['Ahri'])))
  const turn = { game: 2, step: step('pick'), taken: ['Zed'], list: ['Ahri'] }
  expect(earlier([matches[0], ...many], 'now', turn, 'G2')).toBe(
    'The first Zed by Caps for this team, after 26 games; G2 had picked Ahri in 20/20.',
  )
})

it('says nothing before their first game', () => {
  const turn = { game: 1, step: step('ban'), taken: ['Azir'], list: ['Vi'] }
  expect(earlier(matches, 'old', turn, 'G2')).toBeUndefined()
})
