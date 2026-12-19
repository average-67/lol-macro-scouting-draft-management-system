import { useEffect, useEffectEvent, useState } from 'react'
import type { ActionIn, BoardIn, Role } from '@/api/generated'
import { useBoard, useFearless } from '@/api/generated'
import { ok } from '@/lib/query/api'
import {
  addAction,
  type BestOf,
  type Game,
  newSeries,
  nextGame,
  patchCurrent,
  type Roles,
  undo,
  withLaneRoles,
} from '@/lib/draft/series'

function useBoardFor(body: BoardIn) {
  const board = useBoard()
  const ledger = useFearless()
  const post = useEffectEvent(() => {
    board.mutate({ data: body })
    ledger.mutate({ data: body })
  })
  const key = JSON.stringify(body)
  useEffect(() => post(), [key])
  return {
    board: ok(board.data),
    ledger: ok(ledger.data),
    err: board.data && board.data.status !== 200 ? board.data.data.code : undefined,
  }
}

export function useSeries(us: string, them: string) {
  const [pair, setPair] = useState(`${us}|${them}`)
  const [bestOf, setBestOf] = useState<BestOf>(3)
  const [games, setGames] = useState<Game[]>(() => newSeries(us, them))
  const [view, setView] = useState<number | null>(null)
  const [roles, setRoles] = useState<Roles>({})
  const reset = () => {
    setGames(newSeries(us, them))
    setView(null)
    setRoles({})
  }
  if (pair !== `${us}|${them}`) {
    setPair(`${us}|${them}`)
    reset()
  }
  const { board, ledger, err } = useBoardFor({
    teams: [us, them],
    best_of: bestOf,
    game1_holder: games[0].first_pick,
    games,
  })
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
    err,
    roles: withLaneRoles(roles, board, games.length),
    reset,
    setCurrent: (patch: Partial<Game>) => setGames((g) => patchCurrent(g, patch)),
    add: (action: ActionIn, role?: Role | null) => {
      if (role && action.champion)
        setRoles((r) => ({ ...r, [`${games.length}|${action.champion}`]: role }))
      setGames((g) => addAction(g, action))
    },
    undo: () => {
      setGames(undo)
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
