import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionsBody } from '@/components/champions/champions-body'

const state = vi.hoisted(() => ({ pick: undefined as string | undefined, setPick: vi.fn() }))

vi.mock('@/hooks/address/use-pick', () => ({ usePick: () => state }))
vi.mock('@/hooks/data/use-teams', async () => (await import('../../helpers/links-mock')).teams)
vi.mock('@/components/shared/pictures/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/champions/champion-card', () => ({
  ChampionCard: () => null,
  ChampionHero: () => null,
  useBeside: () => ({ tiles: [], mates: 0 }),
}))
vi.mock('@/components/champions/patch-moves', () => ({ PatchMoves: () => null }))
vi.mock('@/components/champions/league-presence', () => ({ LeaguePresence: () => null }))
vi.mock('@/components/shared/cards/lane-leaders', () => ({ LaneLeaders: () => null }))
Element.prototype.scrollIntoView = vi.fn()

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const row = (champion: string, role: string, count: number) =>
  ({ champion, role, picked: { count, total: 69 } }) as TeamChampion

const show = (...champions: TeamChampion[]) =>
  render(<ChampionsBody team="a" c={{ games: 69, champions } as ChampionsOut} />)

it('marks a champion played in two roles with a star in each role', () => {
  show(
    row('Rakan', 'support', 11),
    row('Jayce', 'top', 4),
    row('Jayce', 'mid', 2),
    row('Rakan', 'bot', 1),
  )
  const starred = screen.getAllByText('Flex').map((mark) => mark.closest('button')!)
  expect(starred.map((b) => b.textContent)).toEqual(['FlexJayce6%4/69', 'FlexJayce3%2/69'])
  expect(within(screen.getByRole('region', { name: 'top' })).getByRole('button')).toBe(starred[0])
  fireEvent.click(starred[0])
  expect(state.setPick).toHaveBeenCalledWith('Jayce')
})

it('has no star when the second role is a single game', () => {
  show(row('Rakan', 'support', 11), row('Rakan', 'bot', 1))
  expect(screen.queryByText('Flex')).toBeNull()
  expect(screen.queryByText(/Star:/)).toBeNull()
})

it('says that the team did not play a picked champion and presses no tile', () => {
  state.pick = 'Zed'
  show(row('Rakan', 'support', 11))
  expect(screen.getByRole('heading', { name: /did not play Zed$/ })).toBeTruthy()
  expect(screen.getByText('Picked in 0/69 games with these filters.')).toBeTruthy()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
  state.pick = undefined
})

it('leaves out champions under 3% of games and counts them, unless one is chosen', () => {
  show(row('Rumble', 'top', 9), row('Sion', 'top', 2), row('Swain', 'top', 1))
  const top = within(screen.getByRole('region', { name: 'top' }))
  expect(top.getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Rumble13%9/69',
    'Sion3%2/69',
  ])
  expect(top.getByText('1 more, each under 3%').dataset.tip).toBe('Swain')
  cleanup()
  state.pick = 'Swain'
  show(row('Rumble', 'top', 9), row('Swain', 'top', 1))
  expect(screen.getByRole('button', { pressed: true }).textContent).toContain('Swain')
  state.pick = undefined
})
