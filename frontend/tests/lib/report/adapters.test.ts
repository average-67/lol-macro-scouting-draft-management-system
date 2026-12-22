import { expect, it } from 'vitest'
import type { AccuracyRow, Flag, FlagsOut, SheetOut } from '@/api/generated'
import { planData } from '@/lib/report/adapters'

const sheet = {
  team_bans: [],
  first_bans: [],
  first_picks: [],
  lineup: [],
  players: [],
} as unknown as SheetOut
const flag = {
  kind: 'vision',
  subject: '',
  value: 9,
  league_value: 8.8,
  count: 142,
  total: 142,
  league: null,
} as unknown as Flag

it('marks an average so the report never prints its sample as a percentage', () => {
  const plan = planData(sheet, 'FlyQuest', false, {
    flags: { flags: [flag] } as unknown as FlagsOut,
    accuracy: [{ kind: 'vision', result: 'holds_up' }] as unknown as AccuracyRow[],
  })
  expect(plan.held).toEqual([
    expect.objectContaining({
      mean: true,
      name: 'Vision score per minute',
      value: '9.0, league 8.8',
    }),
  ])
})

it('gives a series that has not started no share', () => {
  const state = { wins: {}, locked: [], over: false, game_number: 1 }
  const plan = planData(sheet, 'FlyQuest', true, { state } as never, { team: 'a', opponent: 'b' })
  expect(plan.series[0].name).toBe('0-0')
  expect(plan.series[0].share).toBeUndefined()
})
