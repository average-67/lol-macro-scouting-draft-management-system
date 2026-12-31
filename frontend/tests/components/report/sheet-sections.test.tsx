import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { planData } from '@/lib/report/adapters'
import { dataLine } from '@/lib/report/lines'
import { GRID_LINE } from '@/lib/text/notices'
import { sheetCsv } from '@/lib/report/csv'
import { expect, test, vi } from 'vitest'
import { ReportEditor, Sections } from '@/components/report/report-editor'
import { BLOCKS } from '@/components/report/sheet-sections'
import { emptyDraft, reconcile } from '@/lib/report/report-store'
import oldDrafts from '../../../e2e/fixtures/old-report-draft.json'

vi.mock('@/hooks/use-lineup', async () => (await import('../lineup-mock')).everyone)
vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({
    champion: (name: string) => ({ to: `/champions/${name}` }),
    player: (name: string) => ({ to: `/players/${name}` }),
  }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))

vi.mock('@/components/shared/champion-icon', () => ({
  ChampionIcon: () => null,
  LoadingArt: () => null,
  MAP_IMAGE: '',
}))

test('champion tiles open Champions, the lineup opens Players and the champion', () => {
  const champions = [{ champion: 'Ezreal', games: rate(9, 12) }]
  const lineup = planData(
    {
      first_bans: [{ champion: 'Olaf', rate: rate(12, 20) }],
      first_picks: [],
      team_bans: [],
      players: [{ name: 'Zven', role: 'bot', champions }],
    } as never,
    'LYON',
  )
  const view = render(
    <>{BLOCKS.filter((b) => ['lineup', 'plan'].includes(b.id)).map((b) => b.render(lineup))}</>,
  )
  const to = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(to('Zven')).toBe('/players/Zven')
  expect(to('Ezreal')).toBe('/champions/Ezreal')
  expect(to('Olaf')).toBe('/champions/Olaf')
  view.unmount()
})

test('stored order wins, new blocks follow in registry order, unknown ids drop', () => {
  const known = BLOCKS.map((b) => b.id)
  expect(reconcile(['plan', 'gone'], known, {})).toEqual([
    'plan',
    'tendencies',
    'lineup',
    'series',
    'objectives',
    'head-to-head',
    'held',
  ])
})

const rate = (count: number, total: number) => ({ count, total })
const extra = {
  state: { wins: { c9: 1, t1: 0 }, game_number: 2, over: false, locked: ['Azir'] },
  objectives: {
    first_takes: [{ first: 'herald', took: rate(9, 12) }],
    first_turret: { took: rate(7, 12) },
    dragon_share: { team: 0.62, games: rate(11, 12) },
  },
  economy: { gd15: { gold_at_15: 320.4, ahead_in: rate(8, 12), games: rate(12, 12) } },
  matchup: {
    head_to_head: {
      games: rate(3, 5),
      series_won: rate(1, 2),
      blue: rate(2, 3),
      red: rate(1, 2),
      first_pick: rate(0, 0),
    },
  },
  accuracy: [
    { kind: 'after_win_red', result: 'holds_up' },
    { kind: 'gd15', result: 'holds_up' },
    { kind: 'vision', result: 'record' },
  ],
  flags: {
    flags: [
      { kind: 'after_win_red', subject: null, count: 6, total: 10, league: null, value: null },
      {
        kind: 'gd15',
        subject: null,
        count: 5,
        total: 10,
        league: null,
        value: 300,
        league_value: 0,
      },
    ],
  },
}
const sheet = { first_bans: [], first_picks: [], team_bans: [], players: [] } as never
const data = planData(sheet, 'T1', extra as never, { team: 'c9', opponent: 't1' })
const rowsOf = (id: string) => BLOCKS.find((b) => b.id === id)!.rows(data)

test('new blocks give rows with x of n', () => {
  expect(rowsOf('series')[0]).toMatchObject({ item: '1-0', share: { count: 1, total: 1 } })
  expect(rowsOf('series')[1]).toMatchObject({ item: 'Azir' })
  expect(rowsOf('objectives')[0]).toMatchObject({
    item: 'First herald',
    share: { count: 9, total: 12 },
  })
  expect(rowsOf('objectives').at(-1)).toMatchObject({
    detail: [{ text: undefined }, { text: 'Gold lead at 15:00: +320' }, { text: undefined }],
    share: { count: 8, total: 12 },
  })
  expect(rowsOf('head-to-head').map((r) => r.item)).not.toContain('Picked first')
  expect(rowsOf('head-to-head')[1]).toMatchObject({ item: 'Series won', unit: 'series' })
  expect(rowsOf('held')).toMatchObject([
    { item: 'Plays red after a win', share: { count: 6, total: 10 } },
    {
      item: 'Gold lead at 15:00',
      detail: [{}, {}, { text: '+300' }],
      share: { count: 5, total: 10 },
    },
  ])
})

test('data line is in the csv', () => {
  const known = Object.fromEntries(
    BLOCKS.map((b) => [b.id, { title: b.title, rows: b.rows(data) }]),
  )
  const csv = sheetCsv(emptyDraft(), ['objectives'], known, dataLine())
  expect(csv).toContain('Ahead in gold at 15:00')
  expect(csv).toContain(`Source,${GRID_LINE}`)
})

test('a saved two-page draft draws in its order, with its edits and without what was taken off', () => {
  const key = 'report-draft:lol:cloud9-kia:lyon:default'
  localStorage.setItem(key, JSON.stringify(oldDrafts[key]))
  const cell = (champion: string) => ({ champion, rate: rate(12, 20) })
  const plan = planData(
    {
      first_bans: [cell('Olaf'), cell('Lucian')],
      first_picks: [cell('Ahri')],
      team_bans: [{ subject: 'Nocturne', rate: rate(6, 10) }],
      players: [],
    } as never,
    'LYON',
    {},
    { team: 'cloud9-kia', tag: 'C9' },
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ReportEditor
        game="lol"
        team="cloud9-kia"
        opponent="lyon"
        sections={BLOCKS.map((b) => ({ ...b, render: () => b.render(plan) }))}
      >
        <Sections />
      </ReportEditor>
    </QueryClientProvider>,
  )
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
  expect(titles.slice(0, 3)).toEqual(['Draft plan', 'Their calls', 'Bans and picks'])
  expect(titles).not.toContain('The lineup')
  expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
    'C9 ban first',
    'C9 banned against LYON',
  ])
  expect(screen.queryByText('C9 first ban')).toBeNull()
  expect(screen.getByText('C9 first pick')).toBeDefined()
  expect(screen.getAllByText('12/20 games').length).toBeGreaterThan(0)
})
