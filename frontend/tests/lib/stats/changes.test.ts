import { expect, it } from 'vitest'
import { changesByDay } from '@/lib/stats/changes'

it('puts the patch and the new players of a day in one line, each once', () => {
  expect(
    changesByDay([
      { kind: 'patch', date_key: '2026-07-26', value: '16.14' },
      { kind: 'roster', date_key: '2026-07-26', value: 'Loki ' },
      { kind: 'roster', date_key: '2026-07-26', value: 'Loki' },
      { kind: 'roster', date_key: '2026-07-26', value: 'Tactical' },
      { kind: 'patch', date_key: '2026-08-01', value: '16.15' },
    ]),
  ).toEqual({
    '2026-07-26': 'patch 16.14, first game of Loki, Tactical',
    '2026-08-01': 'patch 16.15',
  })
})
