import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useUnknown } from '@/hooks/address/use-unknown'

const here = vi.hoisted(() => ({ path: '', search: {}, list: [{ slug: 'lyon' }] }))
vi.mock('@tanstack/react-router', () => ({
  useLocation: ({ select }: { select: (l: { pathname: string }) => unknown }) =>
    select({ pathname: here.path }),
}))
vi.mock('@/hooks/data/use-teams', () => ({
  usePageSearch: () => here.search,
  useRouteTeam: () => 'c9',
  useTeamList: () => ({ list: here.list }),
}))

const on = (page: string, search: object) => {
  Object.assign(here, { path: `/teams/c9${page}`, search })
  return renderHook(useUnknown).result.current
}

beforeEach(() => {
  here.list = [{ slug: 'lyon' }]
})

it('names an opponent of the address that the data does not have', () => {
  const nobody = { code: 'opponent_not_found', params: { opponent: 'nobody' } }
  expect(on('', { vs: 'nobody' })).toEqual(nobody)
  expect(on('/draft', { vs: 'nobody' })).toEqual(nobody)
  expect(on('/draft', { vs: 'lyon' })).toBeUndefined()
})

it('takes no team as its own opponent', () => {
  const same = { code: 'same_team', params: { opponent: 'c9' } }
  expect(on('/draft', { vs: 'c9' })).toEqual(same)
  expect(on('', { vs: 'c9' })).toEqual(same)
})

it('leaves alone what the page does not read, and waits for the teams', () => {
  expect(on('/items', { vs: 'nobody' })).toBeUndefined()
  here.list = []
  expect(on('/draft', { vs: 'nobody' })).toBeUndefined()
})
