import { render, screen } from '@testing-library/react'
import { type ComponentType, Suspense, useState } from 'react'
import { expect, it, vi } from 'vitest'
import { Route } from '@/routes/teams/$team/forecast'

const at = vi.hoisted(() => ({ team: 'a' }))

vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useNavigate: () => () => {},
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ team: at.team }),
    useSearch: () => ({}),
  }),
}))
vi.mock('@/api/generated', async (original) => ({
  ...(await original<object>()),
  useHistory: () => ({
    data: { status: 200, data: { matches: [{ key: 'k', opponent: 'o', replay: true }] } },
  }),
  useReplay: () => ({ data: { status: 200, data: { key: 'k' } } }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  useTeamList: () => ({ name: (slug: string) => slug }),
}))
vi.mock('@/components/forecast/score-tile', () => ({ ScoreTile: () => null }))
vi.mock('@/components/dash/last-matches', () => ({ LastMatches: () => null }))
vi.mock('@/components/page-head/page-head', () => ({ PageHead: () => null, Status: () => null }))
vi.mock('@/components/forecast/call-draft', () => ({
  CallDraft: ({ team }: { team: string }) => <p>draft of {useState(team)[0]}</p>,
}))

const Forecast = (Route.options as { component: ComponentType & { preload?: () => Promise<void> } })
  .component
await Forecast.preload?.()

it('keeps no call of one team when the address names another', async () => {
  const view = () => (
    <Suspense>
      <Forecast />
    </Suspense>
  )
  const page = render(view())
  expect(await screen.findByText('draft of a')).toBeTruthy()
  at.team = 'b'
  page.rerender(view())
  expect(screen.getByText('draft of b')).toBeTruthy()
})
