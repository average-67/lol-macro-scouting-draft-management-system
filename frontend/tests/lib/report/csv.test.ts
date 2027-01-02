import { expect, test } from 'vitest'
import { entryRows, planData } from '@/lib/report/adapters'
import { cell, sheetCsv, toCsv } from '@/lib/report/csv'
import { emptyDraft } from '@/lib/report/report-store'
import { BLOCKS } from '@/components/report/sheet/sheet-sections'
import type { SheetOut } from '@/api/generated'

const rate = (count: number, total: number) => ({ count, total })
const sheet = {
  first_bans: [{ champion: 'Azir', rate: rate(12, 20) }],
  first_picks: [{ champion: 'Ahri', rate: rate(3, 20) }],
  team_bans: [{ subject: 'Olaf', rate: rate(6, 10) }],
  opponent_bans: [],
  players: [
    {
      name: 'Faker',
      role: 'mid',
      played: rate(20, 20),
      champions: [{ champion: 'Azir', games: rate(10, 20) }],
    },
  ],
} as unknown as SheetOut

const data = planData(sheet, 'T1', {}, { team: 'c9', tag: 'C9' })
const known = Object.fromEntries(BLOCKS.map((b) => [b.id, { title: b.title, rows: b.rows(data) }]))
const order = BLOCKS.map((b) => b.id)

test('registry ids are unique and each block gives rows', () => {
  expect(new Set(order).size).toBe(order.length)
  expect(known.lineup.rows[0]).toMatchObject({ item: 'Faker', share: { count: 10, total: 20 } })
})

test('csv carries x of n for every number', () => {
  const csv = sheetCsv(emptyDraft(), order, known)
  expect(csv.split('\r\n')[0]).toBe('Block,Item,Detail,Count,Total,Sample')
  expect(csv).toMatch(/How to beat them,Take Azir from Faker,.*,10,20,10\/20 games/)
  expect(csv).toContain('Bans and picks,Olaf,C9 banned against T1,6,10,6/10 games')
})

test('hidden block, kept-off item, edited title and order are honoured', () => {
  const d = {
    ...emptyDraft(),
    hidden: ['lineup'],
    off: { plan: ['ban:Azir'] },
    text: { 'plan/title': 'My plan' },
  }
  const csv = sheetCsv(d, ['plan', 'keys', 'lineup'], known)
  expect(csv).not.toContain('The lineup')
  expect(csv).not.toContain('My plan,Azir')
  expect(csv).toContain('My plan,Ahri')
  expect(csv.indexOf('My plan')).toBeLessThan(csv.indexOf('How to beat them'))
})

test('own blocks export and cells are quoted and formula-safe', () => {
  const d = {
    ...emptyDraft(),
    own: { n: { kind: 'note' as const, title: 'Note, 1', text: '=SUM(A1)', items: [], map: '' } },
  }
  expect(sheetCsv(d, ['n'], known)).toContain(`"Note, 1",'=SUM(A1)`)
  expect(cell('a"b')).toBe('"a""b"')
  expect(toCsv([['x', 1]])).toBe('x,1\r\n')
  expect(entryRows([])).toEqual([])
})

test('edited tile texts reach the file', () => {
  const [row] = known.plan.rows
  const d = { ...emptyDraft(), text: { [`plan/${row.keys?.at(-1)}:name`]: 'Their comfort ban' } }
  expect(sheetCsv(d, ['plan'], known)).toContain('Their comfort ban')
})

test('tiles and their rows come in the order the coach dragged them', () => {
  const order = { plan: ['row:They pick first', 'row:They ban first', 'aimed:Olaf'] }
  const csv = sheetCsv({ ...emptyDraft(), order }, ['plan'], known)
  const items = csv.trim().split('\r\n').slice(1)
  expect(items.map((l) => l.split(',')[1])).toEqual(['Ahri', 'Azir', 'Olaf'])
})
