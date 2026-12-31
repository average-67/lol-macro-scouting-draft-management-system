import { QueryClient } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  parseSearchWith,
  stringifySearchWith,
} from '@tanstack/react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { APP } from '@/lib/game/app'
import { CLOUD9 } from '@/lib/teams/team-option'

const known = vi.hoisted(() => ['a', 'b', 'c'])

vi.mock('@/lib/query/load-teams', () => ({
  TeamListFailed: class extends Error {},
  loadTeams: async () => known.map((slug) => ({ slug })),
}))

vi.setConfig({ testTimeout: 20_000 })

const { routeTree } = await import('@/routeTree.gen')

async function open(url: string, saved?: string) {
  localStorage.clear()
  if (saved) localStorage.setItem('team', saved)
  const history = createMemoryHistory({ initialEntries: [url] })
  const router = createRouter({
    routeTree,
    history,
    context: { queryClient: new QueryClient() },
    stringifySearch: stringifySearchWith((v) => (typeof v === 'string' ? v : JSON.stringify(v))),
    parseSearch: parseSearchWith((v) => v),
  })
  await router.load()
  await vi.waitFor(() => expect(router.state.status).toBe('idle'))
  return { router, history }
}

const set = (search: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(search)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  )

type Row = [
  start: string,
  path: string,
  route: string,
  search: Record<string, string>,
  saved?: string,
]

const PAGES: Row[] = [
  [
    '/draft?team=a&opponent=b&window=2026&side=blue',
    '/teams/a/draft',
    '/teams/$team/draft',
    { vs: 'b', window: '2026' },
  ],
  [
    '/players?team=a&opponent=b&side=red&game=2&window=all',
    '/teams/a/players',
    '/teams/$team/players',
    { window: 'all', side: 'red', game: '2' },
  ],
  [
    '/economy?team=a&game=2&side=blue',
    '/teams/a/economy',
    '/teams/$team/economy',
    { side: 'blue' },
  ],
  ['/maps?team=a&side=blue', '/teams/a/maps', '/teams/$team/maps', { side: 'blue' }],
  [
    '/jungle?team=a&window=2026&game=1',
    '/teams/a/jungle',
    '/teams/$team/jungle',
    { window: '2026' },
  ],
  [
    '/matchup?team=a&opponent=b&gone=Ahri,Azir',
    '/teams/a/matchup',
    '/teams/$team/matchup',
    { vs: 'b', gone: 'Ahri,Azir' },
  ],
  ['/report?team=a&opponent=b&role=top', '/teams/a/report', '/teams/$team/report', { vs: 'b' }],
  [
    '/?team=a&opponent=b&side=blue&game=3',
    '/teams/a',
    '/teams/$team/',
    { vs: 'b', side: 'blue', game: '3' },
  ],
  ['/draft?team=a&opponent=a', '/teams/a/draft', '/teams/$team/draft', { vs: 'a' }],
  ['/teams/a/players?opponent=b', '/teams/a/players', '/teams/$team/players', {}],
  ['/teams/a/draft?opponent=b&vs=c', '/teams/a/draft', '/teams/$team/draft', { vs: 'c' }],
  ['/draft/?team=a', '/teams/a/draft', '/teams/$team/draft', {}],
  ['/Draft?team=a', '/teams/a/draft', '/teams/$team/draft', {}],
  ['/summary?team=a&window=2026', '/teams/a', '/teams/$team/', { window: '2026' }],
  ['/brief?team=a&opponent=b', '/teams/a/report', '/teams/$team/report', { vs: 'b' }],
  ['/reference?team=a&window=2026', '/accuracy', '/accuracy', {}],
  ['/draft?window=2026', '/teams/b/draft', '/teams/$team/draft', { window: '2026' }, 'b'],
  ['/draft?window=2026', '/teams', '/teams/', { from: '/draft', window: '2026' }],
  ['/', '/teams', '/teams/', {}, 'zzz'],
  ['/', '/teams', '/teams/', {}],
  ['/', '/teams', '/teams/', {}, 'b'],
  ['/?team=b', '/teams/b', '/teams/$team/', {}],
]

describe('an old or a team URL ends on its team page', () => {
  it.each(PAGES)('%s', async (start, path, route, search, saved) => {
    const { router, history } = await open(start, saved)
    const leaf = router.state.matches.at(-1)!
    expect(history.length).toBe(1)
    expect(router.state.location.pathname).toBe(path)
    expect(set(router.state.location.search)).toEqual(search)
    expect(leaf.routeId).toBe(route)
    expect(set(leaf.search)).toEqual(search)
    const team = path.match(/^\/teams\/([^/]+)/)?.[1]
    if (team) expect(leaf.params).toMatchObject({ team })
  })
})

it('/ opens on Cloud9 against the opponent it met most, once both are known', async () => {
  known.push(CLOUD9, APP.rival)
  const { router } = await open('/')
  known.splice(3)
  expect(router.state.location.href).toBe(`/teams/${APP.rival}?vs=${CLOUD9}`)
})

describe('a URL that stays as it is', () => {
  it.each([
    ['/teams/a/players?game=0&side=green&window=', '/teams/$team/players'],
    ['/teams/a/draft/', '/teams/$team/draft'],
    ['/accuracy?team=a', '/accuracy'],
    ['/about?team=a', '/about'],
  ])('%s keeps its URL and reads no stray filter', async (start, route) => {
    const { router, history } = await open(start)
    const leaf = router.state.matches.at(-1)!
    expect(history.length).toBe(1)
    expect(router.state.location.href).toBe(start)
    expect(leaf.routeId).toBe(route)
    if (route.startsWith('/teams/')) expect(set(leaf.search)).toEqual({})
  })
})

describe('a URL with no page', () => {
  it.each([
    '/no-such-page?team=a',
    '/operator',
    '/habits',
    '/method',
    '/sheet',
    '/veto',
    '/maps/utility',
  ])('%s shows the 404 page and keeps its URL', async (start) => {
    const { router, history } = await open(start)
    expect(history.length).toBe(1)
    expect(router.state.location.href).toBe(start)
    expect(router.state.matches.at(-1)).toMatchObject({ routeId: '/$', status: 'notFound' })
  })

  it('/draft?team=zzz opens the team path, which shows "Team not found"', async () => {
    const { router, history } = await open('/draft?team=zzz')
    expect(history.length).toBe(1)
    expect(router.state.location.pathname).toBe('/teams/zzz/draft')
    expect(router.state.matches.find((m) => m.routeId === '/teams/$team')).toMatchObject({
      status: 'notFound',
    })
  })
})

beforeEach(() => localStorage.clear())
