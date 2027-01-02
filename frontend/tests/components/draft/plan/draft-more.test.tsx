import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { DraftMore } from '@/components/draft/plan/draft-more'
import type { Series } from '@/hooks/data/use-series'

const state = vi.hoisted(() => ({ show: '' }))
vi.mock('@/hooks/address/use-pick', () => ({
  usePick: () => ({ pick: state.show, setPick: () => {} }),
}))
vi.mock('@/components/filters/page-filters', () => ({ PageFilters: () => null }))
vi.mock('@/components/draft/plan/ledger', () => ({ ComfortLeft: () => null }))
vi.mock('@/components/shared/layout/bento', async (real) => ({
  ...(await real<object>()),
  Bento: ({ children }: { children: ReactNode }) => children,
  Tile: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/components/shared/cards/holds', () => ({ Holds: () => null }))
vi.mock('@/components/shared/layout/names', () => ({ PlayerName: () => null }))
vi.mock('@/components/shared/pictures/player-flag', () => ({ PlayerFlag: () => null }))
vi.mock('@/components/shared/pictures/champion-icon', () => ({ ChampionIcon: () => null }))

const more = (s: object) => (
  <DraftMore s={s as Series} us="us" them="them" name={(x) => x} waiting={null} />
)

it('This step shows that the board is still loading', () => {
  state.show = 'options'
  render(more({ games: [] }))
  expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy()
})

const drafting = (game_number: number) => ({
  games: [],
  ledger: {
    state: { game_number },
    answers_left: [],
    side_by_game: [],
    plan: {},
    next_game: { teams: { us: [{ role: 'mid', player: 'A', champions: ['Zed'] }] } },
    pool_by_game: [],
  },
})

it('bans tried for one game are open again in the next', () => {
  state.show = 'comfort'
  const ban = () => screen.getByRole('button', { name: 'Ban Zed' })
  const { rerender } = render(more(drafting(2)))
  fireEvent.click(ban())
  expect(ban().getAttribute('aria-pressed')).toBe('true')
  rerender(more(drafting(3)))
  expect(ban().getAttribute('aria-pressed')).toBe('false')
})
