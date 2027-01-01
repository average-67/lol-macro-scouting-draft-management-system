import { expect, it } from 'vitest'
import type { HistorySeries } from '@/api/generated'
import { dateTip, historyOptions, shortDate } from '@/lib/text/history-text'

const series = (opponent: string, event: string, picks: string[]) =>
  ({ opponent, event, games: [{ picks }] }) as unknown as HistorySeries

it('writes the day first and names the month in the tooltip', () => {
  expect(shortDate('2026-10-03')).toBe('3/10/2026')
  expect(dateTip('2026-10-03')).toBe('3 Oct 2026')
})

it('lists each opponent and picked champion once, most games first', () => {
  const o = historyOptions([series('lyon', 'a', ['Vi', 'Ashe']), series('lyon', 'a', ['Vi'])])
  expect(o).toEqual({
    opponents: [{ value: 'lyon', count: 2 }],
    champions: [
      { value: 'Vi', count: 2 },
      { value: 'Ashe', count: 1 },
    ],
  })
})
