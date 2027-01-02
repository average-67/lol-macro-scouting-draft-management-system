import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MatchPartProps } from '@/components/match/part'

const failed = vi.hoisted(() => ({ now: false }))

vi.mock('@/api/generated', async (load) => ({
  ...(await load<object>()),
  useHistory: () => ({ data: { status: 200, data: { matches: [] } } }),
  useReplay: () => {
    const steps = [
      {
        step: 1,
        kind: 'ban',
        played: ['Gnar'],
        shown: ['Gnar', 'Azir'],
        hit: true,
        place: 1,
        miss: null,
      },
      {
        step: 3,
        kind: 'ban',
        played: ['Vi'],
        shown: ['Azir'],
        hit: false,
        place: 8,
        miss: 'close',
      },
    ]
    const games = [{ game_number: 1, steps }]
    if (failed.now) return { isPending: false, data: undefined }
    return {
      isPending: false,
      data: { status: 200, data: { hit: { count: 1, total: 2 }, games } },
    }
  },
}))
vi.mock('@/components/shared/layout/names', () => ({
  ChampionName: ({ name }: { name: string }): ReactNode => name,
  PlayerName: ({ name }: { name: string }): ReactNode => name,
  TeamName: ({ slug }: { slug: string }): ReactNode => slug,
}))
vi.mock('@/components/shared/pictures/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/shared/cards/holds', () => ({
  Holds: ({ kind, label }: { kind: string; label: string }) => <i>{`${label}: ${kind}`}</i>,
}))
vi.mock('@/hooks/address/use-links', () => ({ useLinks: () => ({ champion: () => undefined }) }))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (s: string) => s, options: [{ slug: 'lyon' }] }),
}))

import { OurCalls } from '@/components/match/calls'
import { Draft } from '@/components/match/draft'

const game = {
  game_number: 1,
  side: 'red',
  first_pick: true,
  patch: null,
  steps: [
    { step: 1, who: 'team', kind: 'ban', champion: 'Gnar' },
    { step: 2, who: 'opponent', kind: 'ban', champion: 'Ahri' },
  ],
}
const props = {
  s: { key: 'k', opponent: 'lyon', replay: true },
  game,
  team: 'c9',
} as unknown as MatchPartProps

afterEach(cleanup)

it('shows every step of both teams, with the place on our list', () => {
  render(<OurCalls {...props} />)
  expect(screen.getAllByText('Ban, step 1: 1st on our list')).toHaveLength(2)
  expect(screen.getAllByText('Ban, step 3: 8th on our list')).toHaveLength(2)
  expect(screen.getByText('6th to 10th on our list')).toBeTruthy()
})

it('says how far each list was tested', () => {
  render(<OurCalls {...props} />)
  expect(screen.getByText('Bans: ban_in_list')).toBeTruthy()
  expect(screen.getByText('Picks: pick_in_list')).toBeTruthy()
})

it('says who picked first, not who had First Selection', () => {
  render(<Draft {...props} />)
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
    'c9 · Red side · First pick',
    'lyon · Blue side',
  ])
})

it('says when the calls do not load', () => {
  failed.now = true
  render(<OurCalls {...props} />)
  expect(screen.getByText('Could not load this. Try again.')).toBeTruthy()
  failed.now = false
})
