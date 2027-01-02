import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { Flag } from '@/api/generated'
import { HeldCalls } from '@/components/players/held-calls'

const measure = (kind: string, subject: string | null = null) =>
  ({
    kind,
    subject,
    side: null,
    count: 30,
    total: 30,
    league: null,
    value: 9,
    league_value: 6,
  }) as Flag

const flags = [
  {
    ...measure('after_loss_first_pick'),
    count: 22,
    total: 52,
    league: { count: 642, total: 880 },
    value: null,
    league_value: null,
  },
  measure('vision'),
  measure('trait_cs_per_min_15', 'Hans Sama'),
]
const answer = (data: object) => ({ data: { status: 200, data } })
vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useFlags: () => answer({ flags }),
  usePlayers: () => answer({ players: [] }),
  useChampions: () => answer([]),
}))
vi.mock('@/hooks/data/use-accuracy', () => ({
  useAccuracyTable: () => ({
    q: { isPending: false },
    data: { rows: flags.map(({ kind }) => ({ kind, result: 'holds_up' })) },
  }),
}))
vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))

type LinkProps = { to: string; search: object; hash?: string; 'aria-label'?: string }

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, search, hash, 'aria-label': label }: LinkProps) => (
    <a href={[to, JSON.stringify(search), hash].filter(Boolean).join(' ')} aria-label={label} />
  ),
  useSearch: () => ({ side: 'blue', vs: 't1' }),
}))

it('opens the page that shows the same number', () => {
  render(<HeldCalls team="g2" window="all" />)
  const hrefOf = (name: string) => screen.getAllByRole('link', { name })[0].getAttribute('href')
  expect(screen.queryByRole('link', { name: 'Plays red less often after a win' })).toBeNull()
  expect(hrefOf('Vision score a minute')).toBe('/teams/$team/objectives {"window":"all"}')
  expect(hrefOf('Hans Sama')).toBe('/teams/$team/players {"window":"all","player":"Hans Sama"}')
})
