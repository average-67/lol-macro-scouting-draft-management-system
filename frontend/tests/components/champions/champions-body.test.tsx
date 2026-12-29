import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChampionsOut, TeamChampion } from '@/api/generated'
import { ChampionsBody } from '@/components/champions/champions-body'

const state = vi.hoisted(() => ({ pick: undefined as string | undefined, setPick: vi.fn() }))

vi.mock('@/hooks/use-pick', () => ({ usePick: () => state }))
vi.mock('@/hooks/use-teams', async () => (await import('../links-mock')).teams)
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/champions/champion-card', () => ({
  ChampionCard: () => null,
  ChampionHero: () => null,
  useBeside: () => ({ tiles: [], mates: 0 }),
}))
vi.mock('@/components/champions/patch-moves', () => ({ PatchMoves: () => null }))
vi.mock('@/components/champions/league-presence', () => ({ LeaguePresence: () => null }))
vi.mock('@/components/shared/lane-leaders', () => ({ LaneLeaders: () => null }))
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

it('shows a champion played in two roles as flex, with the games of each role', () => {
  show(
    row('Rakan', 'support', 11),
    row('Jayce', 'top', 4),
    row('Jayce', 'mid', 2),
    row('Rakan', 'bot', 1),
  )
  const flex = within(screen.getByRole('region', { name: 'flex' })).getAllByRole('button')
  expect(flex.map((b) => b.getAttribute('aria-label'))).toEqual([
    'Jayce, top 6% mid 3%, flex, top 4, mid 2 of 69 games',
  ])
  fireEvent.click(flex[0])
  expect(state.setPick).toHaveBeenCalledWith('Jayce')
})

it('has no flex row when the second role is a single game', () => {
  show(row('Rakan', 'support', 11), row('Rakan', 'bot', 1))
  expect(screen.queryByRole('region', { name: 'flex' })).toBeNull()
  expect(screen.queryByText(/Flex:/)).toBeNull()
})

it('says that the team did not play a picked champion and presses no tile', () => {
  state.pick = 'Zed'
  show(row('Rakan', 'support', 11))
  expect(screen.getByRole('heading', { name: /did not play Zed$/ })).toBeTruthy()
  expect(screen.getByText('Picked in 0/69 games with these filters.')).toBeTruthy()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
  state.pick = undefined
})
