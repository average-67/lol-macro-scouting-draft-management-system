import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistoryParams } from '@/api/generated'

const asked = vi.hoisted(() => [] as HistoryParams[])

vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useHistory: (_team: string, p: HistoryParams) => {
    asked.push(p)
    const matches = ['b', 'c'].map((opponent) => ({ opponent, games: [] }))
    const series_record = { count: 1, total: 2 }
    return { isPending: false, data: { status: 200, data: { matches, series_record } } }
  },
}))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [] }),
}))
vi.mock('@/components/filters/filter-panel', () => ({
  Select: (p: { label: string; value: string; onChange: (v: string) => void }) => (
    <input aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
  ),
}))
vi.mock('@/components/history/series-cards', () => ({ SeriesCards: () => null }))

import { HistoryList } from '@/components/history/history-list'

afterEach(cleanup)

it('drops its own filters when the window changes, and stays in place', () => {
  const { container, rerender } = render(<HistoryList team="a" window="all" title="Recent" />)
  const card = container.firstChild
  fireEvent.change(screen.getByLabelText('Opponent'), { target: { value: 'b' } })
  expect(asked.at(-1)?.opponent).toBe('b')
  rerender(<HistoryList team="a" window="cup" title="Recent" />)
  expect(asked.at(-1)).toMatchObject({ window: 'cup', opponent: undefined })
  expect(container.firstChild).toBe(card)
})

it.each([{ team: 'b' }, { opponent: 'c' }])('starts over for another team or opponent', (next) => {
  const { container, rerender } = render(<HistoryList team="a" title="Recent" />)
  const card = container.firstChild
  rerender(<HistoryList team="a" title="Recent" {...next} />)
  expect(container.firstChild).not.toBe(card)
})

it('gives the record, and leaves it out where the page does not want it', () => {
  const { rerender } = render(<HistoryList team="a" window="all" title="Recent" />)
  expect(screen.getByText('Won 1 of 2 series')).toBeTruthy()
  rerender(<HistoryList team="a" window="all" title="Recent" record={false} />)
  expect(screen.queryByText(/^Won/)).toBeNull()
})
