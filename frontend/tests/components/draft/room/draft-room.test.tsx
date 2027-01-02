import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActionIn } from '@/api/generated'
import { DraftRoom } from '@/components/draft/room/draft-room'
import type { Series } from '@/hooks/data/use-series'
import { type Game, KIND, newGame, teamAt } from '@/lib/draft/series'

const champions = [
  { name: 'Galio', icon: 'Galio', roles: ['mid', 'top'] },
  { name: 'Jinx', icon: 'Jinx', roles: ['bot'] },
  { name: 'Zed', icon: 'Zed', roles: ['mid'] },
]
vi.mock('@/hooks/address/use-place', () => ({ useCountry: () => undefined }))
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useChampions: () => ({ data: { status: 200, data: champions } }),
  useTeams: () => ({ data: undefined }),
}))
vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))
vi.mock('@/components/draft/room/series-setup', () => ({ SeriesSetup: () => null }))

const add = vi.fn()
const onAuto = vi.fn()
const nextGame = vi.fn()
const sides = {
  us: 'us',
  them: 'them',
  teams: [],
  name: (s: string) => (s === 'us' ? 'Us' : 'Them'),
  onUs: vi.fn(),
  onThem: vi.fn(),
}

function played(n: number, picks: Record<number, string> = {}): Game {
  const g = newGame('us', 'them')
  const actions = Array.from({ length: n }, (_, i): ActionIn => ({
    kind: KIND(i + 1),
    team: teamAt(g, i + 1),
    champion: picks[i + 1] ?? null,
  }))
  return { ...g, actions }
}

const show = (game: Game, roles: Series['roles'] = {}, more: object = {}, auto?: boolean) =>
  render(
    <DraftRoom
      s={
        {
          games: [game],
          current: game,
          shown: 0,
          live: true,
          bestOf: 3,
          roles,
          add,
          ...more,
        } as unknown as Series
      }
      sides={{ ...sides, auto, onAuto }}
    />,
  )
const seat = (side: string, role: string) =>
  screen.getByRole('region', { name: side }).querySelector(`[data-seat=${role}]`) as HTMLElement

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

afterEach(() => vi.useRealTimers())

it('says whose turn it is and waits for the lock', () => {
  show(played(0))
  expect(screen.getByRole('heading', { name: 'Us bans' })).toBeTruthy()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Ban' }).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Zed' }))
  expect(add).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Ban Zed' }))
  expect(add).toHaveBeenCalledWith({ kind: 'ban', team: 'us', champion: 'Zed' }, undefined)
})

it('a chosen pick already sits in its seat, and takes the open role when its own is filled', () => {
  show(played(9, { 7: 'Zed', 8: 'Jinx' }), { '1|Zed': 'mid', '1|Jinx': 'bot' })
  expect(within(seat('Us, blue side', 'mid')).getByText('Zed')).toBeTruthy()
  expect(within(seat('Them, red side', 'bot')).getByText('Jinx')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Galio' }))
  fireEvent.click(screen.getByRole('button', { name: 'Lock in Galio' }))
  expect(add).toHaveBeenCalledWith({ kind: 'pick', team: 'us', champion: 'Galio' }, 'top')
})

it('an arrow marks the seat that picks, with the name of the pick on stage', () => {
  show(played(9, { 7: 'Zed', 8: 'Jinx' }), { '1|Zed': 'mid', '1|Jinx': 'bot' })
  expect(within(seat('Us, blue side', 'mid')).getByText('B1')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Galio' }))
  expect(within(seat('Us, blue side', 'top')).getByText('B2')).toBeTruthy()
})

it('after step 20 it shows who meets whom and asks who won', () => {
  show(played(20, { 7: 'Zed', 8: 'Galio' }), { '1|Zed': 'mid', '1|Galio': 'mid' })
  const map = screen.getByRole('figure', { name: 'Who meets whom' })
  expect(within(map).getByAltText('Zed')).toBeTruthy()
  expect(within(map).getByAltText('Galio')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Who won game 1?' })).toBeTruthy()
  expect(screen.queryByRole('searchbox')).toBeNull()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Start game 2' }).disabled).toBe(
    true,
  )
})

it.each([
  [0, ['Us']],
  [1, ['Them']],
  [20, []],
])('after %i steps it lights the team on turn', (steps, names) => {
  show(played(steps))
  const lit = [...document.querySelectorAll('[data-turn] > div:first-of-type p:first-child')]
  expect(lit.map((p) => p.textContent)).toEqual(names)
})

const won = (winner: string) => ({ ...played(20, { 7: 'Zed', 8: 'Galio' }), winner })

it('the loser of a game picks first in the next one, and the tab names the winner', () => {
  show(won('us'), {}, { nextGame })
  expect(screen.getByText('Them picks first')).toBeTruthy()
  expect(screen.getByText('Sides swap. 2 champions are locked.')).toBeTruthy()
  expect(screen.getAllByRole('tab')[0].textContent).toContain('Us won')
  fireEvent.click(screen.getByRole('button', { name: 'Start game 2' }))
  expect(nextGame).toHaveBeenCalled()
})

it('an earlier game names its winner and leads back to the open one', () => {
  const view = vi.fn()
  const second = newGame('them', 'us')
  show(won('us'), {}, { games: [won('us'), second], current: second, live: false, view })
  expect(screen.getByRole('heading', { name: 'Game 1: Us won' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back to game 2' }))
  expect(view).toHaveBeenCalledWith(1)
})

it('a won series has no next game', () => {
  const games = [won('them'), won('us'), won('us')]
  show(games[2], {}, { games, shown: 2 })
  expect(screen.getByText('Series over')).toBeTruthy()
  expect(screen.getByText('Us won 2 to 1')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Start game/ })).toBeNull()
})

const board = (...names: string[]) => ({
  board: {
    state: { next: { step: 2 }, game_number: 1, locked: [] },
    options: {
      kind: 'ban',
      options: names.map((champion) => ({ champion, why: [], rate: { count: 1, total: 2 } })),
    },
    lineups: {},
  },
})

it.each([
  ['the first open name of our list', ['Zed', 'Jinx'], 'Jinx'],
  ['no ban when our list has no name left', [], null],
])('Bot pick takes %s', (_, names, champion) => {
  vi.useFakeTimers()
  show(played(1, { 1: 'Zed' }), {}, board(...names), true)
  expect(add).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(add.mock.calls.map(([step]) => step)).toEqual([{ kind: 'ban', team: 'them', champion }])
})

it('the opponent waits for you until Bot pick is on', () => {
  vi.useFakeTimers()
  show(played(1), {}, board('Jinx'))
  vi.runAllTimers()
  expect(add).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Bot pick' }))
  expect(onAuto).toHaveBeenCalledWith(true)
})

it('the list of the step stays in its place while you search, with five places at any time', () => {
  const { container } = show(played(1), {}, board('Jinx'))
  const places = () => container.querySelectorAll('div:has(> h3) + ul > li')
  expect(places()).toHaveLength(5)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zed' } })
  expect(screen.getByRole('heading', { name: 'What they may ban' })).toBeTruthy()
  expect(places()).toHaveLength(5)
})

it('an earlier game shows no win chance of the game being drafted', () => {
  const second = newGame('them', 'us')
  show(
    played(20),
    {},
    {
      games: [played(20), second],
      current: second,
      live: false,
      board: { win: { blue: 70, red: 30 }, state: { locked: [] }, lineups: {} },
    },
  )
  expect(screen.queryByText(/to win/)).toBeNull()
})
