import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { act, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ApiDownBanner, setApiDown, TeamLayoutError } from '@/components/errors/api-down'
import { TeamListFailed } from '@/lib/query/load-teams'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
  useRouter: () => ({}),
}))

it('raises the banner once per failed team list, so a remount with the old error keeps it cleared', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiDownBanner />
    </QueryClientProvider>,
  )
  const props = { error: new TeamListFailed(500), reset: () => {} } as ErrorComponentProps
  const first = render(<TeamLayoutError {...props} />)
  expect(screen.queryByRole('alert')).not.toBeNull()
  act(() => setApiDown(false))
  first.unmount()
  render(<TeamLayoutError {...props} />)
  expect(screen.queryByRole('alert')).toBeNull()
  render(<TeamLayoutError {...props} error={new TeamListFailed(0)} />)
  expect(screen.queryByRole('alert')).not.toBeNull()
})
