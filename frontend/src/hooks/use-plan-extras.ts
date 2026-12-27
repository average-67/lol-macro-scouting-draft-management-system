import { useEffect } from 'react'
import { useBoard, useEconomy, useFlags, useMatchup, useObjectives } from '@/api/generated'
import type { Extra } from '@/lib/report/adapters'
import { useAccuracyTable } from '@/hooks/use-accuracy'
import { useDetail } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { useSeriesFeed } from '@/lib/report/series-feed'

/** The answers beside `/sheet` that the planner's extra blocks read; the series is the one set up on the draft board, else an empty one. */
export function usePlanExtras(team: string, opponent: string | undefined, window: string): Extra {
  const params = { window }
  const on = { query: { enabled: !!opponent } }
  const detail = { query: { enabled: useDetail(team) } }
  const objectives = useObjectives(team, params, detail)
  const economy = useEconomy(team, params, detail)
  const flags = useFlags(team, params)
  const matchup = useMatchup(team, { opponent: opponent ?? '', window }, on)
  const accuracy = useAccuracyTable().data?.rows
  const fed = useSeriesFeed((f) => f.kept?.body)
  const board = useBoard()
  const mine = fed && opponent && fed.teams[0] === team && fed.teams[1] === opponent
  const body = JSON.stringify(mine ? fed : { teams: [team, opponent], games: [] })
  useEffect(() => {
    if (opponent) board.mutate({ data: JSON.parse(body) })
    // board.mutate is stable per render; the body is the trigger
  }, [body, opponent])
  return {
    state: ok(board.data)?.state,
    objectives: ok(objectives.data),
    economy: ok(economy.data),
    flags: ok(flags.data),
    accuracy,
    matchup: ok(matchup.data),
  }
}
