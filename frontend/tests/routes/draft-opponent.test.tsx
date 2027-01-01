import { fireEvent, render, screen } from '@testing-library/react'
import { type ComponentType, Suspense } from 'react'
import { expect, it, vi } from 'vitest'
import type { Sides } from '@/components/draft/room/series-setup'
import { Route } from '@/routes/teams/$team/draft'

const state = vi.hoisted(() => ({ navigate: vi.fn(), remember: vi.fn() }))

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useNavigate: () => state.navigate,
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ team: 'c9' }),
    useSearch: () => ({ vs: 'g2' }),
  }),
}))
vi.mock('@/api/generated', () => ({
  useHabits: () => ({ data: undefined }),
  useTeams: () => ({ isPending: false }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ list: [{ slug: 'g2' }], options: [], name: (s: string) => s }),
}))
vi.mock('@/hooks/data/use-series', () => ({
  useSeries: () => ({ games: [], shown: 0, live: false, current: { actions: [] } }),
}))
vi.mock('@/lib/nav/carry', () => ({ rememberMyTeam: state.remember }))
vi.mock('@/components/draft/room/draft-room', () => ({
  DraftRoom: ({ sides }: { sides: Sides }) => (
    <button type="button" onClick={() => sides.onThem('t1')}>
      pick
    </button>
  ),
}))
vi.mock('@/components/page-head/page-head', () => ({ PageHead: () => null, Status: () => null }))
vi.mock('@/components/draft/plan/draft-more', () => ({ DraftMore: () => null }))

const Draft = (Route.options as { component: ComponentType & { preload?: () => Promise<void> } })
  .component
await Draft.preload?.()

it('remembers an opponent picked on Draft', async () => {
  render(
    <Suspense>
      <Draft />
    </Suspense>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'pick' }))
  expect(state.remember).toHaveBeenCalledWith('t1')
  expect(state.navigate).toHaveBeenCalledWith({ to: '.', search: { vs: 't1' } })
})
