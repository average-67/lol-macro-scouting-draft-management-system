import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HistoryParams, HistorySeries } from '@/api/generated'

const asked = vi.hoisted(() => [] as HistoryParams[])
const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<Record<string, unknown>>(() => ({}))
})
type Go = { search: (now: object) => Record<string, unknown> }
type SeriesCardsProps = {
  matches: HistorySeries[]
  linkOf: (s: HistorySeries) => (string | number | undefined)[]
}
const byWindow: Record<string, string[]> = { all: ['b', 'c'], cup: ['c'] }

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
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [] }),
  usePageSearch: () => url(),
}))
vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({ match: (...at: unknown[]) => at }),
}))
vi.mock('@/components/filters/filter-panel', () => ({
  Select: (p: { label: string; value: string; onChange: (v: string) => void }) => (
    <input aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
  ),
}))
vi.mock('@/components/history/series-cards', () => ({
  SeriesCards: ({ matches, linkOf }: SeriesCardsProps) => (
    <ul>
      {matches.map((s) => (
        <li key={s.key}>{linkOf(s).filter(Boolean).join(' game ')}</li>
      ))}
    </ul>
  ),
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
  fireEvent.change(screen.getByLabelText('They picked'), { target: { value: 'Ahri' } })
  expect(url.getState()).toEqual({ matchPick: 'Ahri' })
  expect(asked.at(-1)).toMatchObject({ champion: 'Ahri', how: 'picked' })
  expect(rows()).toEqual(['b game 2', 'c game 2'])
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  expect(Object.values(url.getState()).some(Boolean)).toBe(false)
})

it('gives the record, and leaves it out where the page does not want it', () => {
  const { rerender } = render(<HistoryList team="a" window="all" title="Recent" />)
  expect(screen.getByText('Won 1 of 2 series')).toBeTruthy()
  rerender(<HistoryList team="a" window="all" title="Recent" record={false} />)
  expect(screen.queryByText(/^Won/)).toBeNull()
})
