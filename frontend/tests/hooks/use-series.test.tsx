import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardIn } from '@/api/generated'
import { useSeries } from '@/hooks/use-series'
import { newGame } from '@/lib/draft/series'
import { useSeriesFeed } from '@/lib/report/series-feed'

const posts = vi.hoisted(() => ({ board: [] as BoardIn[], fearless: [] as BoardIn[] }))

vi.mock('@/api/generated', () => ({
  useBoard: () => ({ mutate: ({ data }: { data: BoardIn }) => posts.board.push(data) }),
  useFearless: () => ({ mutate: ({ data }: { data: BoardIn }) => posts.fearless.push(data) }),
}))

type Props = { us: string; them: string; window?: string }

const mount = () =>
  renderHook(({ us, them }: Props) => useSeries(us, them), {
    initialProps: { us: 'lyon', them: 'cloud9-kia' } as Props,
  })

const ban = (team: string) => ({ kind: 'ban' as const, team, champion: 'Ahri' })

beforeEach(() => {
  posts.board.length = 0
  posts.fearless.length = 0
  useSeriesFeed.setState({ kept: undefined })
})

describe('useSeries', () => {
  it('a window change re-renders with the same teams and keeps the series and its POSTs', () => {
    const { result, rerender } = mount()
    act(() => result.current.add(ban('lyon')))
    const sent = posts.board.length
    rerender({ us: 'lyon', them: 'cloud9-kia', window: 'all' })
    expect(result.current.current.actions).toHaveLength(1)
    expect(result.current.started).toBe(true)
    expect(posts.board).toHaveLength(sent)
    expect(posts.board.at(-1)?.games?.at(-1)?.actions).toHaveLength(1)
  })

  it('keeps the series when the coach leaves the page and comes back', () => {
    const first = mount()
    act(() => first.result.current.setBestOf(5))
    act(() => first.result.current.add(ban('lyon')))
    first.unmount()
    const { result } = mount()
    expect(result.current.current.actions).toHaveLength(1)
    expect(result.current.bestOf).toBe(5)
  })

  it('a change of them resets the series', () => {
    const { result, rerender } = mount()
    act(() => result.current.add(ban('lyon')))
    rerender({ us: 'lyon', them: 'g2-esports' })
    expect(result.current.games).toEqual([newGame('lyon', 'g2-esports')])
    expect(result.current.started).toBe(false)
  })

  it('a change of us resets the series', () => {
    const { result, rerender } = mount()
    act(() => result.current.add(ban('lyon')))
    rerender({ us: 'fuego', them: 'cloud9-kia' })
    expect(result.current.games).toEqual([newGame('fuego', 'cloud9-kia')])
  })

  it('posts the series after each step, with as many actions as steps taken', () => {
    const { result } = mount()
    act(() => result.current.add(ban('lyon')))
    act(() => result.current.add({ kind: 'ban', team: 'cloud9-kia', champion: null }))
    for (const sent of [posts.board.at(-1), posts.fearless.at(-1)]) {
      expect(sent?.teams).toEqual(['lyon', 'cloud9-kia'])
      expect(sent?.games?.at(-1)?.actions).toHaveLength(2)
    }
    act(() => result.current.undo())
    expect(posts.board.at(-1)?.games?.at(-1)?.actions).toHaveLength(1)
  })
})
