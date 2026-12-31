import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardIn } from '@/api/generated'
import { useSeries } from '@/hooks/data/use-series'
import { newGame } from '@/lib/draft/series'
import { useSeriesFeed } from '@/lib/report/series-feed'

const server = vi.hoisted(() => ({
  board: [] as BoardIn[],
  fearless: [] as BoardIn[],
  wait: undefined as Promise<void> | undefined,
  waitLedger: undefined as Promise<void> | undefined,
  ledgerStatus: 200,
}))
const stepsOf = (b?: BoardIn) => b?.games?.at(-1)?.actions?.length

vi.mock('@/api/generated', () => ({
  board: async (body: BoardIn) => {
    server.board.push(body)
    await server.wait
    return { status: 200, data: { steps: stepsOf(body) } }
  },
  fearless: async (body: BoardIn) => {
    server.fearless.push(body)
    await server.waitLedger
    return { status: server.ledgerStatus, data: {} }
  },
}))

type Props = { us: string; them: string; window?: string }

const mount = async () => {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const page = renderHook(({ us, them }: Props) => useSeries(us, them), {
    initialProps: { us: 'lyon', them: 'cloud9-kia' } as Props,
    wrapper,
  })
  const s = () => page.result.current
  const answered = (steps: number) =>
    waitFor(() => {
      expect(s().board).toEqual({ steps })
      expect(s().stale).toBe(false)
    })
  await answered(stepsOf({ teams: ['', ''], games: s().games })!)
  return { ...page, s, answered }
}

const ban = (team: string) => ({ kind: 'ban' as const, team, champion: 'Ahri' })

beforeEach(() => {
  server.board.length = 0
  server.fearless.length = 0
  server.wait = undefined
  server.waitLedger = undefined
  useSeriesFeed.setState({ kept: undefined })
})

describe('useSeries', () => {
  it('a window change re-renders with the same teams and keeps the series and its board', async () => {
    const { s, answered, rerender } = await mount()
    act(() => s().add(ban('lyon')))
    await answered(1)
    const sent = server.board.length
    rerender({ us: 'lyon', them: 'cloud9-kia', window: 'all' })
    expect(s().current.actions).toHaveLength(1)
    expect(s().started).toBe(true)
    expect(server.board).toHaveLength(sent)
  })

  it('keeps the series when the coach leaves the page and comes back', async () => {
    const first = await mount()
    act(() => first.s().setBestOf(5))
    await first.answered(0)
    act(() => first.s().add(ban('lyon')))
    first.unmount()
    const { s } = await mount()
    expect(s().current.actions).toHaveLength(1)
    expect(s().bestOf).toBe(5)
  })

  it('a change of them resets the series and drops the old board', async () => {
    const { s, rerender } = await mount()
    act(() => s().add(ban('lyon')))
    rerender({ us: 'lyon', them: 'g2-esports' })
    expect(s().games).toEqual([newGame('lyon', 'g2-esports')])
    expect(s().started).toBe(false)
    expect(s().board).toBeUndefined()
  })

  it('a change of us resets the series', async () => {
    const { s, rerender } = await mount()
    act(() => s().add(ban('lyon')))
    rerender({ us: 'fuego', them: 'cloud9-kia' })
    expect(s().games).toEqual([newGame('fuego', 'cloud9-kia')])
  })

  it('asks for the board of each step, and shows a known one again on undo', async () => {
    const { s, answered } = await mount()
    act(() => s().add(ban('lyon')))
    await answered(1)
    act(() => s().add({ kind: 'ban', team: 'cloud9-kia', champion: null }))
    await answered(2)
    for (const sent of [server.board.at(-1), server.fearless.at(-1)]) {
      expect(sent?.teams).toEqual(['lyon', 'cloud9-kia'])
      expect(stepsOf(sent)).toBe(2)
    }
    act(() => s().undo())
    await answered(1)
  })

  it('keeps the last board until the next one is in, and takes no step from it', async () => {
    const { s, answered } = await mount()
    let arrive = () => {}
    server.wait = new Promise((done) => (arrive = done))
    act(() => s().add(ban('lyon')))
    await waitFor(() => expect(server.board).toHaveLength(2))
    expect(s().board).toEqual({ steps: 0 })
    expect(s().stale).toBe(true)
    act(() => s().add(ban('cloud9-kia')))
    expect(s().current.actions).toHaveLength(1)
    arrive()
    await answered(1)
  })

  it('says so while the plan is older than the board', async () => {
    const { s, answered } = await mount()
    let arrive = () => {}
    server.waitLedger = new Promise((done) => (arrive = done))
    act(() => s().add(ban('lyon')))
    await answered(1)
    expect(s().ledgerStale).toBe(true)
    arrive()
    await waitFor(() => expect(s().ledgerStale).toBe(false))
  })

  it('says when the plan did not come, so its tabs do not load for ever', async () => {
    server.ledgerStatus = 500
    const { s } = await mount()
    await waitFor(() => expect(s().err).toBe('failed'))
    server.ledgerStatus = 200
    act(() => s().retry())
    await waitFor(() => expect(s().err).toBeUndefined())
  })
})
