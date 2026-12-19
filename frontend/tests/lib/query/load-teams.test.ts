import { QueryClient } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import { loadTeams, TeamListFailed } from '@/lib/query/load-teams'

const answer = vi.hoisted(() => vi.fn())

vi.mock('@/api/generated', () => ({
  getTeamsQueryOptions: () => ({ queryKey: ['/api/teams'], queryFn: answer }),
}))

it('fails on a non-2xx team list and asks again on the next load', async () => {
  const client = new QueryClient()
  answer.mockResolvedValueOnce({ status: 500, data: {} })
  const failed = await loadTeams(client).catch((e: unknown) => e)
  expect(failed).toBeInstanceOf(TeamListFailed)
  expect((failed as TeamListFailed).status).toBe(500)
  answer.mockResolvedValueOnce({ status: 200, data: [{ slug: 'a' }] })
  await expect(loadTeams(client)).resolves.toEqual([{ slug: 'a' }])
})

it('fails with status 0 when the team list does not answer', async () => {
  answer.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  const failed = await loadTeams(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
    .then(() => undefined)
    .catch((e: unknown) => e)
  expect((failed as TeamListFailed).status).toBe(0)
})
