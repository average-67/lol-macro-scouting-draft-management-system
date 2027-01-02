import { expect, it } from 'vitest'
import type { EconomyOut, ObjectivesOut, SheetOut } from '@/api/generated'
import { planKeys } from '@/lib/report/keys'

const rate = (count: number, total: number) => ({ count, total })

const sheet = (games = rate(18, 41)) =>
  ({
    players: [
      { name: 'Loki', champions: [{ champion: 'Ahri', games: rate(4, 40) }] },
      {
        name: 'Tactical',
        champions: [
          { champion: 'Lucian', games: rate(9, 41) },
          { champion: 'Ezreal', games },
        ],
      },
    ],
  }) as unknown as SheetOut

const objectives = (herald = rate(12, 20)) =>
  ({
    first_takes: [
      { first: 'herald', took: herald, clock_s: 944 },
      { first: 'grubs', took: rate(6, 20), clock_s: 500 },
    ],
    first_turret: { took: rate(9, 20), clock_s: null },
  }) as unknown as ObjectivesOut

const economy = (behind = rate(3, 10)) =>
  ({
    won_when: [
      { when: 'ahead_15', won: rate(9, 10) },
      { when: 'behind_15', won: behind },
    ],
  }) as unknown as EconomyOut

it('names a champion to ban, the lead to play for and the objective to contest', () => {
  const keys = planKeys(sheet(), { objectives: objectives(), economy: economy() })
  expect(keys.map((x) => `${x.verb} ${x.title}`)).toEqual([
    'Ban Ezreal',
    'Lead Gold at 15:00',
    'Contest First herald',
  ])
  expect(keys.map((x) => x.share)).toEqual([rate(18, 41), rate(3, 10), rate(12, 20)])
  expect(keys.map((x) => x.next)).toEqual([
    { note: 'Then expect', title: 'Lucian', share: rate(9, 41) },
    { note: 'When ahead', title: 'They win', share: rate(9, 10) },
    { note: 'Be there by', title: '15:44' },
  ])
})

it('leaves out a key that rests on too few games or that the numbers do not carry', () => {
  expect(planKeys(sheet(rate(3, 4)), {}).map((x) => x.champion)).toEqual(['Lucian'])
  expect(planKeys(sheet(), { economy: economy(rate(10, 10)) })).toHaveLength(1)
  expect(planKeys(sheet(), { objectives: objectives(rate(10, 20)) })).toHaveLength(1)
})
