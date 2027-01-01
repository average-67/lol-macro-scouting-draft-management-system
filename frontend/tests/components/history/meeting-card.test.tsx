import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { HistorySeries } from '@/api/generated'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} aria-label={(rest as { 'aria-label'?: string })['aria-label']}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => slug.toUpperCase(), options: [] }),
}))
vi.mock('@/components/shared/pictures/champion-icon', () => ({
  ChampionIcon: () => null,
  WideArt: ({ name }: { name: string }) => <img src={name} alt="" />,
}))

import { MeetingCard } from '@/components/history/meeting-card'

const played = (game_number: number, won: boolean, steps: object[] = []) => ({
  game_number,
  won,
  side: won ? 'blue' : 'red',
  first_pick: won,
  picks: ['Ahri', 'Vi'],
  steps,
})
const series = (games: object[]) =>
  ({
    key: 'a',
    opponent: 't1',
    won: true,
    date: '2026-01-02',
    event: 'Cup',
    score: { count: 2, total: 3 },
    games,
  }) as unknown as HistorySeries
const GO = { to: '/match' } as never
const squares = () => screen.getAllByRole('listitem')

afterEach(cleanup)

it('opens the match and has a square for each game, on the picture of their first pick', () => {
  const steps = [
    { who: 'opponent', kind: 'pick', champion: 'Azir' },
    { who: 'team', kind: 'ban', champion: 'Rell' },
    { who: 'team', kind: 'pick', champion: 'Vi' },
  ]
  const { container } = render(
    <MeetingCard s={series([played(1, true, steps), played(2, false)])} go={GO} team="c9" />,
  )
  const link = screen.getByRole('link', { name: /^2:1\s*Won\s*, 2 Jan 2026, Cup/ })
  expect(link.getAttribute('href')).toBe('/match')
  expect(screen.getByRole('list', { name: 'Games' })).toBeTruthy()
  expect(squares().map((square) => square.textContent)).toEqual(['W', 'L'])
  expect(container.querySelector('img')?.getAttribute('src')).toBe('Vi')
})

it('says on a square which game it was, the side, the first pick and the champions', () => {
  render(<MeetingCard s={series([played(1, true), played(2, false)])} team="c9" />)
  expect(squares().map((square) => square.dataset.tip)).toEqual([
    'Game 1\nWon\nBlue side: First pick\nTheir picks: Ahri, Vi',
    'Game 2\nLost\nRed side\nTheir picks: Ahri, Vi',
  ])
})
