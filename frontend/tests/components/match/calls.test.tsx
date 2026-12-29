import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { MatchPartProps } from '@/components/match/part'

const url = await vi.hoisted(async () => {
  const { create } = await import('zustand')
  return create<{ step?: string }>(() => ({}))
})

vi.mock('@/api/generated', async (load) => ({
  ...(await load<object>()),
  useHistory: () => ({ data: { status: 200, data: { matches: [] } } }),
  useReplay: () => {
    const step = (n: number, champion: string) => ({
      step: n,
      kind: 'ban',
      played: [champion],
      shown: [],
      hit: null,
    })
    const games = [{ game_number: 1, steps: [step(1, 'Gnar'), step(3, 'Vi')] }]
    return {
      isPending: false,
      data: { status: 200, data: { hit: { count: 1, total: 2 }, games } },
    }
  },
}))
vi.mock('@/components/shared/names', () => ({
  ChampionName: ({ name }: { name: string }): ReactNode => name,
  PlayerName: ({ name }: { name: string }): ReactNode => name,
  TeamName: ({ slug }: { slug: string }): ReactNode => slug,
}))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))
vi.mock('@/components/shared/holds', () => ({ Holds: ({ kind }: { kind: string }) => kind }))
vi.mock('@/hooks/use-links', () => ({ useLinks: () => ({ champion: () => undefined }) }))
vi.mock('@/hooks/use-pick', () => ({
  usePick: () => ({ pick: url().step, setPick: (step: string) => url.setState({ step }) }),
}))

import { Calls } from '@/components/match/calls'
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

it('opens the step of the address, and says when the game did not have it', () => {
  url.setState({ step: '3' })
  render(<Calls {...props} />)
  expect(screen.getByText('Our list, ban step 3')).toBeTruthy()
  expect(screen.queryByText(/is not in the data/)).toBeNull()
  cleanup()
  url.setState({ step: '99' })
  render(<Calls {...props} />)
  expect(screen.getByText('Step 99 is not in the data for this game.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /^Ban Vi/ }))
  expect(screen.queryByText(/is not in the data/)).toBeNull()
})

it('says how far each list was tested', () => {
  render(<Calls {...props} />)
  expect(screen.getByText('Ban list: ban_in_list')).toBeTruthy()
  expect(screen.getByText('Pick list: pick_in_list')).toBeTruthy()
})

it('says who picked first, not who had First Selection', () => {
  render(<Draft {...props} />)
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
    'c9 · Red side · First pick',
    'lyon · Blue side',
  ])
})
