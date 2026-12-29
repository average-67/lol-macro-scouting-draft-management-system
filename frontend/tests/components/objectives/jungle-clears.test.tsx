import { cleanup, render, screen } from '@testing-library/react'
import { type ComponentType, lazy, type ReactNode, Suspense } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Route } from '@/routes/teams.$team.jungle'

vi.mock('@/api/generated', () => ({
  useObjectives: () => ({
    data: {
      status: 200,
      data: { jungle: null, first_clears: [{ champion: 'Vi', games: 9, median_s: 200 }] },
    },
  }),
}))
vi.mock('@/hooks/use-links', () => ({
  useLinks: () => ({ champion: (name: string) => ({ to: `/champions/${name}` }) }),
}))
vi.mock('@tanstack/react-router', () => ({
  lazyRouteComponent: (load: () => Promise<Record<string, ComponentType>>, name: string) =>
    lazy(async () => ({ default: (await load())[name] })),
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ team: 'a' }),
    useSearch: () => ({}),
  }),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))
vi.mock('@/components/page-head/page-head', () => ({ PageHead: () => null, Status: () => null }))
vi.mock('@/components/shared/champion-icon', () => ({ ChampionIcon: () => null }))

afterEach(cleanup)

it('a first clear row opens Champions', async () => {
  const Page = Route.options.component as ComponentType
  render(
    <Suspense>
      <Page />
    </Suspense>,
  )
  const link = await screen.findByRole('link', { name: 'Vi' }, { timeout: 5000 })
  expect(link.getAttribute('href')).toBe('/champions/Vi')
})
