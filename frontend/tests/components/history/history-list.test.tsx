import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryParams } from '@/api/generated'

const asked = vi.hoisted(() => [] as HistoryParams[])
const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<Record<string, unknown>>(() => ({}))
})
type Go = { search: (now: object) => Record<string, unknown> }
type MatchRowProps = { go: (string | number | undefined)[] }
const byWindow: Record<string, string[]> = { all: ['b', 'c'], cup: ['c'], none: [] }

vi.mock('@tanstack/react-router', () => ({
  useNavigate:
    () =>
    ({ search }: Go) =>
      url.setState(search(url.getState()), true),
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useHistory: (_team: string, p: HistoryParams) => {
    asked.push(p)
    const matches = byWindow[p.window ?? 'all'].map((opponent) => ({
      key: opponent,
      opponent,
      games: [{ game_number: 2, picks: ['Ahri', 'Vi'] }],
    }))
    const series_record = { count: 1, total: 2 }
    return { isPending: false, data: { status: 200, data: { matches, series_record } } }
  },
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [] }),
  usePageSearch: () => url(),
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: () => ({ match: (...at: unknown[]) => at }),
}))
vi.mock('@/components/filters/select', () => ({
  Select: (p: { label: string; value: string; onChange: (v: string) => void }) => (
    <input aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
  ),
}))
vi.mock('@/components/history/match-row', () => ({
  MatchRow: ({ go }: MatchRowProps) => go.filter(Boolean).join(' game '),
}))
vi.mock('@/components/history/meeting-card', () => ({
  MeetingCard: ({ go }: MatchRowProps) => `card of ${go.filter(Boolean).join(' game ')}`,
}))

import { HistoryList } from '@/components/history/history-list'

const rows = () => screen.queryAllByRole('listitem').map((r) => r.textContent)

beforeEach(() => url.setState({}, true))
afterEach(cleanup)

it('drops a filter the new window does not have', () => {
  const { rerender } = render(<HistoryList team="a" window="all" title="Recent" />)
  fireEvent.change(screen.getByLabelText('Opponent'), { target: { value: 'b' } })
  expect(asked.at(-1)?.opponent).toBe('b')
  rerender(<HistoryList team="a" window="cup" title="Recent" />)
  expect(asked.at(-1)).toMatchObject({ window: 'cup', opponent: undefined })
  expect(screen.getByText('No series with b in this window, so that filter is off.')).toBeTruthy()
})

it('keeps the filters in the address, and opens a match on the game with the champion', () => {
  render(<HistoryList team="a" window="all" title="Recent" />)
  expect(rows()).toEqual(['b', 'c'])
  fireEvent.change(screen.getByLabelText('Champion'), { target: { value: 'Ahri' } })
  expect(url.getState()).toEqual({ matchPick: 'Ahri' })
  expect(asked.at(-1)).toMatchObject({ champion: 'Ahri', how: 'picked' })
  expect(rows()).toEqual(['b game 2', 'c game 2'])
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(Object.values(url.getState()).some(Boolean)).toBe(false)
})

it('draws the meetings of two teams as cards', () => {
  render(<HistoryList team="a" window="cup" opponent="c" title="Past meetings" />)
  expect(rows()).toEqual(['card of c'])
})

it('says that two teams have not met instead of blaming a filter', () => {
  render(<HistoryList team="a" window="none" opponent="d" title="Past" />)
  expect(screen.getByText('No series against d in this window.')).toBeTruthy()
  cleanup()
  byWindow.all = []
  render(<HistoryList team="a" window="all" opponent="d" title="Past" />)
  expect(screen.getByText('a and d have not met.')).toBeTruthy()
})
