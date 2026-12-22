import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ApiDownBanner, setApiDown, TeamLayoutError } from '@/components/errors/api-down'
import { TeamListFailed } from '@/lib/query/load-teams'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
  useRouter: () => ({}),
}))

it('shows one notice for a failed team list and clears the banner', () => {
  setApiDown(true)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiDownBanner />
      <TeamLayoutError error={new TeamListFailed(500)} reset={() => {}} />
    </QueryClientProvider>,
  )
  expect(screen.getAllByRole('alert')).toHaveLength(1)
})
