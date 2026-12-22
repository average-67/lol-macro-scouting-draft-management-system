import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { historyOptions, shortDate } from '@/lib/text/history-text'

const series = (opponent: string, event: string, picks: string[]) =>
  ({ opponent, event, games: [{ picks }] }) as unknown as HistorySeries

it('writes a date nobody can read the wrong way round', () => {
  expect(shortDate('2026-10-03')).toBe('3 Oct 2026')
})

it('lists each opponent and picked champion once', () => {
  const o = historyOptions([series('lyon', 'a', ['Vi', 'Ashe']), series('lyon', 'a', ['Vi'])])
  expect(o).toEqual({ opponents: ['lyon'], champions: ['Ashe', 'Vi'] })
})
