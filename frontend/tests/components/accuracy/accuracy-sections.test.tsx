import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { CallRow } from '@/components/accuracy/accuracy-data'
import { HistoryCard } from '@/components/accuracy/accuracy-sections'

vi.mock('@tanstack/react-router', () => ({ Link: () => null, useLocation: () => '' }))

const share = { count: 10, total: 20 }
const counted = { kind: 'vision', better: true, ours: share, guess: share } as CallRow
const measured = { kind: 'gd15', better: false, sample: 458, sample_unit: 'games' } as CallRow

it('draws no bars for a family and sizes it in one unit', () => {
  render(<HistoryCard rows={[counted, measured]} />)
  expect(screen.queryByText('Plain guess')).toBeNull()
  expect(screen.queryByText('Guess')).toBeNull()
  expect(screen.getByText(/^20 games of one team\./)).toBeTruthy()
})

it('draws the bars of a single test', () => {
  render(<HistoryCard rows={[counted]} />)
  expect(screen.getByText('Plain guess')).toBeTruthy()
})
