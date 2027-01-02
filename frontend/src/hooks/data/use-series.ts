import { type QueryKey, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { ActionIn, BoardIn, Role } from '@/api/generated'
import { board as askBoard, fearless as askLedger } from '@/api/generated'
import { errorOf, ok } from '@/lib/query/api'
import { keptSeries, useSeriesFeed } from '@/lib/report/series-feed'
import {
  addAction,
  type BestOf,
  type Game,
  newSeries,
  nextGame,
  patchCurrent,
  type Roles,
  undo,
  undoOurs,
  withLaneRoles,
} from '@/lib/draft/series'

export const boardError = (m: { isError: boolean; data?: { status: number; data: unknown } }) =>
  m.isError || (m.data && m.data.status !== 200) ? (errorOf(m.data)?.code ?? 'failed') : undefined

const pairOf = (key?: QueryKey) => (key?.[1] as BoardIn | undefined)?.teams.join()

function useBoardFor(body: BoardIn) {
  const placeholderData = <T>(prev: T | undefined, q?: { queryKey: QueryKey }) =>
    pairOf(q?.queryKey) === body.teams.join() ? prev : undefined
  const board = useQuery({
    queryKey: ['/api/draft/board', body],
    queryFn: ({ signal }) => askBoard(body, { signal }),
    placeholderData,
  })
  const ledger = useQuery({
    queryKey: ['/api/draft/fearless', body],
    queryFn: ({ signal }) => askLedger(body, { signal }),
    placeholderData,
  })
  return {
    board: ok(board.data),
    ledger: ok(ledger.data),
    stale: board.isPlaceholderData,
    ledgerStale: ledger.isPlaceholderData,
    err: boardError(board) ?? boardError(ledger),
    retry: () => {
      void board.refetch()
      void ledger.refetch()
    },
  }
}

export function useSeries(us: string, them: string) {
  const [pair, setPair] = useState(`${us}|${them}`)
  const [bestOf, setBestOf] = useState<BestOf>(() => keptSeries(us, them)?.bestOf ?? 3)
  const [games, setGames] = useState<Game[]>(
    () => keptSeries(us, them)?.games ?? newSeries(us, them),
  )
  const [view, setView] = useState<number | null>(null)
  const [roles, setRoles] = useState<Roles>(() => keptSeries(us, them)?.roles ?? {})
  const reset = () => {
    setGames(newSeries(us, them))
    setView(null)
    setRoles({})
  }
  if (pair !== `${us}|${them}`) {
    setPair(`${us}|${them}`)
    reset()
  }
  const body = useMemo<BoardIn>(
    () => ({ teams: [us, them], best_of: bestOf, game1_holder: games[0].first_pick, games }),
    [us, them, bestOf, games],
  )
  const { board, ledger, stale, ledgerStale, err, retry } = useBoardFor(body)
  const keep = useSeriesFeed((f) => f.set)
  useEffect(() => keep({ body, games, bestOf, roles }), [keep, body, games, bestOf, roles])
  const current = games[games.length - 1]
  const shown = Math.min(view ?? games.length - 1, games.length - 1)
  return {
    bestOf,
    setBestOf,
    games,
    current,
    shown,
    live: shown === games.length - 1,
    started: games.length > 1 || current.actions.length > 0,
    board,
    ledger,
    stale,
    ledgerStale,
    err,
    retry,
    roles: withLaneRoles(roles, board, games.length),
    reset,
    setCurrent: (patch: Partial<Game>) => setGames((g) => patchCurrent(g, patch)),
    add: (action: ActionIn, role?: Role | null) => {
      if (stale) return
      if (role && action.champion)
        setRoles((r) => ({ ...r, [`${games.length}|${action.champion}`]: role }))
      setGames((g) => addAction(g, action))
    },
    undo: () => {
      setGames(undo)
      setView(null)
    },
    undoOurs: () => {
      setGames((g) => undoOurs(g, us))
      setView(null)
    },
    nextGame: () => {
      setGames(nextGame)
      setView(null)
    },
    view: (i: number) => setView(i === games.length - 1 ? null : i),
  }
}

export type Series = ReturnType<typeof useSeries>
