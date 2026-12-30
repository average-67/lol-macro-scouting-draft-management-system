import { expect, it } from 'vitest'
import type { HistorySeries, HistoryStep, ReplayOut } from '@/api/generated'
import { draftTurns, goneBefore } from '@/lib/draft/turns'

const step = (n: number, who: 'team' | 'opponent', kind: 'ban' | 'pick', champion?: string) =>
  ({ step: n, who, kind, champion }) as HistoryStep

const series = {
  games: [
    { game_number: 1, steps: [step(1, 'team', 'ban', 'Vi'), step(7, 'opponent', 'pick', 'Azir')] },
    {
      game_number: 2,
      steps: [
        step(1, 'opponent', 'ban', 'Vi'),
        step(2, 'team', 'ban', 'Zed'),
        step(3, 'team', 'ban'),
        step(8, 'team', 'pick', 'Jinx'),
      ],
    },
  ],
} as unknown as HistorySeries

const shown = (n: number, hit: boolean | null) => ({ step: n, shown: ['Vi', 'Zed'], hit })
const replay = {
  games: [
    { game_number: 1, steps: [shown(1, true)] },
    { game_number: 2, steps: [shown(2, true), shown(3, false), shown(8, null)] },
  ],
} as unknown as ReplayOut

it('asks only for the steps our lists were scored on, with the draft before each', () => {
  const turns = draftTurns(replay, series)
  expect(turns.map((t) => [t.id, ...t.taken])).toEqual([
    ['1|1', 'Vi'],
    ['2|2', 'Zed'],
  ])
  expect(turns.map((t) => t.group)).toEqual(['1 1', '2 1'])
  expect(turns[1].before.map((s) => s.champion)).toEqual(['Vi'])
})

it('locks earlier picks only in a series that never repeats one', () => {
  const [, turn] = draftTurns(replay, series)
  expect([...goneBefore(series, turn)]).toEqual([
    ['Azir', 'Locked by Fearless'],
    ['Vi', 'Banned this game'],
  ])
  const repeats = { games: [series.games[0], { ...series.games[0], game_number: 2 }] }
  expect(goneBefore(repeats as HistorySeries, turn).has('Azir')).toBe(false)
})
