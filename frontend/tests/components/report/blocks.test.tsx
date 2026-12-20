import { dataLine, GRID_LINE, planData } from '@/lib/report/adapters'
import { sheetCsv } from '@/lib/report/csv'
import { expect, test } from 'vitest'
import { BLOCKS } from '@/components/report/blocks'
import { emptyDraft, reconcile, moveAcross, moveBy, resetDraft } from '@/lib/report/report-store'

test('stored order wins, new blocks follow in registry order, unknown ids drop', () => {
  const known = BLOCKS.map((b) => b.id)
  expect(reconcile(['plan', 'gone'], known, {})).toEqual([
    'plan',
    'tendencies',
    'lineup',
    'series',
    'objectives',
    'economy',
    'head-to-head',
    'held',
  ])
})

test('reorder: blocks move by one and cross from cover to later pages', () => {
  expect(moveBy(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  expect(moveBy(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
  expect(moveAcross({ cover: ['a', 'b'], later: ['c'] }, 'b', 1)).toEqual({
    cover: ['a'],
    later: ['b', 'c'],
  })
})

const rate = (x: number, n: number) => ({ x, n, unit: 'games', low: null, high: null, thin: n < 8 })
const extra = {
  state: { wins: { c9: 1, t1: 0 }, game_number: 2, over: false, locked: ['Azir'] },
  objectives: {
    first_takes: [{ first: 'herald', took: rate(9, 12) }],
    first_turret: { took: rate(7, 12) },
    dragon_share: { team: 0.62, games: rate(11, 12) },
  },
  economy: { gd15: { team: 320.4, games: rate(12, 12) }, closes_when_ahead: rate(8, 10) },
  matchup: {
    head_to_head: {
      games: rate(3, 5),
      series_won: { ...rate(1, 2), unit: 'series' },
      blue: rate(2, 3),
      red: rate(1, 2),
      first_pick: rate(0, 0),
    },
  },
  flags: {
    flags: [
      { subject: 'Azir', why: 'ban_line', evidence: 'repeats', rate: rate(6, 10) },
      { subject: 'Ahri', why: 'pick_line', evidence: 'history', rate: rate(5, 10) },
    ],
  },
}
const sheet = { first_bans: [], first_picks: [], our_bans: [], players: [] } as never
const data = planData(sheet, 'T1', true, extra as never, { team: 'c9', opponent: 't1' })
const rowsOf = (id: string) => BLOCKS.find((b) => b.id === id)!.rows(data)

test('new blocks give rows with x of n', () => {
  expect(rowsOf('series')[0]).toMatchObject({ item: '1-0', share: { count: 1, total: 1 } })
  expect(rowsOf('series')[1]).toMatchObject({ item: 'Azir' })
  expect(rowsOf('objectives')[0]).toMatchObject({
    item: 'First herald',
    share: { count: 9, total: 12 },
  })
  expect(rowsOf('economy')[0]).toMatchObject({
    detail: '+320 gold on average',
    share: { total: 12 },
  })
  expect(rowsOf('head-to-head').map((r) => r.item)).not.toContain('Picked first')
  expect(rowsOf('held').map((r) => r.item)).toEqual(['Azir'])
})

test('data line is in the csv, and reset gives the default sheet', () => {
  const known = Object.fromEntries(
    BLOCKS.map((b) => [b.id, { title: b.title, rows: b.rows(data) }]),
  )
  const csv = sheetCsv(emptyDraft(), ['economy'], known, dataLine())
  expect(csv).toContain('Gold at 15:00')
  expect(csv).toContain(`Source,${GRID_LINE}`)
  const edited = {
    ...emptyDraft(),
    hidden: ['plan'],
    text: { 'plan/title': 'x' },
    cover: ['lineup'],
  }
  expect(resetDraft(edited)).toEqual(emptyDraft())
})
