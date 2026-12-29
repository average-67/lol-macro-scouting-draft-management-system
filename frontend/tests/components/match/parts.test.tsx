import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MatchPartProps } from '@/components/match/part'

const theirs = vi.hoisted(() => ({ now: {} as Record<string, unknown> }))

vi.mock('@/components/shared/names', () => {
  const text = ({ name, of }: { name?: string; of?: string }) => (
    <span data-of={of}>{name ?? '—'}</span>
  )
  return {
    ChampionName: text,
    PlayerName: text,
    TeamName: ({ slug }: { slug: string }): ReactNode => slug,
  }
})
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/hooks/use-their-match', () => ({ useTheirMatch: () => theirs.now }))
vi.mock('@/hooks/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [] }),
}))

vi.mock('@/api/generated', async (load) => ({
  ...(await load<object>()),
  useReplay: () => ({ isPending: false }),
}))

import { OurCalls } from '@/components/match/calls'
import { Players } from '@/components/match/players'
import { Timeline } from '@/components/match/timeline'

const picks = ['Gnar', 'Vi', 'Azir', 'Jinx', 'Lulu']
const game = {
  game_number: 1,
  picks,
  players: ['a', 'b', 'c', 'd', 'e'],
  their_picks: ['Aatrox', 'Ivern', 'Orianna', 'Ashe', 'Braum'],
  early: [{ first: 'dragon', happened: false }],
}
const props = { s: { opponent: 'lyon' }, game, team: 'c9' } as unknown as MatchPartProps

afterEach(cleanup)

it('pairs each of their players with their champion, not with a seat', () => {
  theirs.now = {
    pending: false,
    s: { games: [{ game_number: 1, picks: ['Braum', 'Aatrox'], players: ['sup', 'top'] }] },
  }
  render(<Players {...props} />)
  const rows = screen.getAllByRole('row').map((r) => r.textContent)
  expect(rows[1]).toBe('TopaGnarAatroxtop')
  expect(rows[5]).toBe('SupporteLuluBraumsup')
})

it('leaves the roles out when a pick is missing, and says when their players are unknown', () => {
  theirs.now = { pending: false }
  render(<Players {...props} game={{ ...props.game, picks: picks.slice(1) }} />)
  expect(screen.queryByText('Role')).toBeNull()
  expect(screen.getByText('The players of lyon are not in the data.')).toBeTruthy()
})

it('does not give a missed objective to the other team', () => {
  render(<Timeline {...props} />)
  expect(screen.getByText('Did not take it first')).toBeTruthy()
  expect(screen.queryByText(/lyon/)).toBeNull()
})

it('says when no lists were scored', () => {
  render(<OurCalls {...props} />)
  expect(screen.getByText('No lists were scored for this match.')).toBeTruthy()
})
