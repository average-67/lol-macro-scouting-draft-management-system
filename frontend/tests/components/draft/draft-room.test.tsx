import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ActionIn } from '@/api/generated'
import { DraftRoom } from '@/components/draft/draft-room'
import type { Series } from '@/hooks/use-series'
import { type Game, KIND, newGame, teamAt } from '@/lib/draft/series'

const champions = [
  { name: 'Galio', icon: 'Galio', roles: ['mid', 'top'] },
  { name: 'Jinx', icon: 'Jinx', roles: ['bot'] },
  { name: 'Zed', icon: 'Zed', roles: ['mid'] },
]
vi.mock('@/api/generated', async (real) => ({
  ...(await real<object>()),
  useChampions: () => ({ data: { status: 200, data: champions } }),
  useTeams: () => ({ data: undefined }),
}))
vi.mock('@/components/shared/holds', () => ({ Holds: () => null }))
vi.mock('@/components/draft/series-setup', () => ({ SeriesSetup: () => null }))

const add = vi.fn()
const sides = {
  us: 'us',
  them: 'them',
  teams: [],
  name: (s: string) => (s === 'us' ? 'Us' : 'Them'),
  onUs: vi.fn(),
  onThem: vi.fn(),
}

/** A game after `n` steps in which every ban was left out. */
function played(n: number, picks: Record<number, string> = {}): Game {
  const g = newGame('us', 'them')
  const actions = Array.from({ length: n }, (_, i): ActionIn => ({
    kind: KIND(i + 1),
    team: teamAt(g, i + 1),
    champion: picks[i + 1] ?? null,
  }))
  return { ...g, actions }
}

const show = (game: Game, roles: Series['roles'] = {}) =>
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
        } as unknown as Series
      }
      sides={sides}
    />,
  )
const seat = (side: string, role: string) =>
  screen.getByRole('region', { name: side }).querySelector(`[data-seat=${role}]`) as HTMLElement

beforeEach(() => {
  add.mockClear()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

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
})
