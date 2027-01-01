import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MatchPartProps } from '@/components/match/part'

const theirs = vi.hoisted(() => ({ now: {} as Record<string, unknown> }))

vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@/components/shared/layout/names', () => {
  const text = ({ name, of }: { name?: string; of?: string }) => (
    <span data-of={of}>{name ?? '—'}</span>
  )
  return {
    ChampionName: text,
    PlayerName: text,
    TeamName: ({ slug }: { slug: string }): ReactNode => slug,
  }
})
vi.mock('@/components/shared/pictures/champion-icon', () => ({
  ChampionIcon: () => null,
  WideArt: () => null,
  useSplash: (name?: string) => name && `/splash/${name}`,
}))
vi.mock('@/components/teams/team-badge', () => ({ TeamBadge: () => null }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/hooks/address/use-links', () => ({
  useLinks: (of?: string) => ({ champion: (name: string) => ({ to: `/${of}/champion/${name}` }) }),
}))
vi.mock('@/hooks/data/use-lineup', () => ({
  useLineup: (of: string) => ({
    player: (name: string) => (name === 'sub' ? undefined : { to: `/${of}/player/${name}` }),
  }),
}))
vi.mock('@/hooks/data/use-their-match', () => ({ useTheirMatch: () => theirs.now }))
const played = vi.hoisted(() => ({ one: undefined as unknown }))
vi.mock('@/hooks/data/use-one-game', () => ({ useGame: () => played }))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [] }),
}))

vi.mock('@/api/generated', async (load) => ({
  ...(await load<object>()),
  useReplay: () => ({ isPending: false }),
}))

import { OurCalls } from '@/components/match/calls'
import { GameNames, useGameLook } from '@/components/match/parts'
import { Players } from '@/components/match/players'
import { Timeline } from '@/components/match/timeline'
import { Hero } from '@/components/shared/cards/hero'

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
  const lanes = screen.getAllByRole('listitem').map((r) => r.textContent!.replaceAll('\u00a0', ''))
  expect(lanes[0]).toBe('c9lyon')
  expect(lanes[1]).toBe('TopaGnarToptopAatrox')
  expect(lanes[2]).toBe('JunglebViJungleIvern')
  expect(lanes[5]).toBe('SupporteLuluSupportsupBraum')
  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(href('Gnar')).toBe('/c9/champion/Gnar')
  expect(href('a')).toBe('/c9/player/a')
  expect(href('Ivern')).toBe('/lyon/champion/Ivern')
  expect(href('top')).toBe('/lyon/player/top')
  expect(screen.queryByRole('link', { name: 'sub' })).toBeNull()
})

it('puts the score of the game on the seat with the champion', () => {
  theirs.now = { pending: false }
  const score = { kills: 5, deaths: 1, assists: 6, cs: 293, gold: 13097, vision: null }
  played.one = {
    seats: [
      { ...score, who: 'team', champion: 'Gnar', damage: null },
      { ...score, who: 'opponent', champion: 'Ashe', kills: 0, damage: 9000 },
    ],
  }
  render(<Players {...props} />)
  expect(screen.getByText('5/1/6').nextSibling!.textContent).toBe('293 creeps13.1k gold')
  expect(screen.getByText('0/1/6').closest('li')!.textContent).toContain('9.0k damage')
  expect(screen.getAllByText(/damage/)).toHaveLength(1)
  played.one = undefined
})

it('leaves the roles out when a pick is missing, and says when their players are unknown', () => {
  theirs.now = { pending: false }
  render(<Players {...props} game={{ ...props.game, picks: picks.slice(1) }} />)
  expect(screen.queryByText('Top')).toBeNull()
  expect(screen.getByText('The players of lyon are not in the data.')).toBeTruthy()
})

it('does not give a missed objective to the other team', () => {
  theirs.now = { pending: false }
  const { rerender } = render(<Timeline {...props} />)
  expect(screen.getByText('First dragon').nextSibling!.textContent).toBe('Not c9')
  const seen = (happened: boolean) => ({
    s: { games: [{ game_number: 1, early: [{ first: 'dragon', happened }] }] },
  })
  theirs.now = seen(true)
  rerender(<Timeline {...props} />)
  expect(screen.getByText('First dragon').nextSibling!.textContent).toBe('lyon')
  theirs.now = seen(false)
  rerender(<Timeline {...props} />)
  expect(screen.getByText('First dragon').nextSibling!.textContent).toBe('Neither team')
})

function Look() {
  const chosen = {
    ...game,
    won: false,
    side: 'red',
    first_pick: true,
    patch: '16.17',
    steps: [
      { who: 'opponent', kind: 'pick', champion: 'Ashe' },
      { who: 'team', kind: 'ban', champion: 'Olaf' },
      { who: 'team', kind: 'pick', champion: 'Jinx' },
    ],
    early: [
      { first: 'herald', happened: true },
      { first: 'dragon', happened: false },
      { first: 'grubs', happened: true },
    ],
  }
  const look = useGameLook({ ...props, game: chosen } as unknown as MatchPartProps)
  return <Hero mark="nexus" title="End" name="c9" {...look} />
}

it('puts the chosen game and the champion picked first in the hero', () => {
  render(<Look />)
  const under = (label: string) => screen.getByText(label).nextSibling!.textContent
  expect(under('Game 1')).toBe('Lostred side, first pick')
  expect(under('First objectives')).toBe('2/3herald and grubs')
  expect(under('Patch')).toBe('16.17')
  expect(screen.getByText('Picked first:').parentElement!.textContent).toBe('Picked first: Jinx')
  expect(document.querySelector('img')!.getAttribute('src')).toBe('/splash/Jinx')
})

it('names one game or several', () => {
  const games = (...n: number[]) => n.map((game_number) => ({ game_number })) as never
  expect(GameNames({ games: games(1) })).toBe('game 1')
  expect(GameNames({ games: games(2, 3, 4) })).toBe('games 2, 3 and 4')
})

it('says when no lists were scored', () => {
  render(<OurCalls {...props} />)
  expect(screen.getByText('No lists were scored for this match.')).toBeTruthy()
})
