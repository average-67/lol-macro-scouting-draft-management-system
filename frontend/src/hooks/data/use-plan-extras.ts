import { useEffect } from 'react'
import {
  useBoard,
  useEconomy,
  useFlags,
  useHabits,
  useMatchup,
  useObjectives,
} from '@/api/generated'
import type { Extra } from '@/lib/report/adapters'
import { useAccuracyTable } from '@/hooks/data/use-accuracy'
import { useDetail } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'
import { useSeriesFeed } from '@/lib/report/series-feed'

export function usePlanExtras(team: string, opponent: string, window: string): Extra {
  const params = { window }
  const detail = { query: { enabled: useDetail(team) } }
  const objectives = useObjectives(team, params, detail)
  const economy = useEconomy(team, params, detail)
  const flags = useFlags(team, params)
  const matchup = useMatchup(team, { opponent, window })
  const habits = useHabits(team, params)
  const accuracy = useAccuracyTable().data?.rows
  const fed = useSeriesFeed((f) => f.kept?.body)
  const { mutate, data: board } = useBoard()
  const mine = fed && fed.teams[0] === team && fed.teams[1] === opponent
  const body = JSON.stringify(mine ? fed : { teams: [team, opponent], games: [] })
  useEffect(() => {
    mutate({ data: JSON.parse(body) })
  }, [mutate, body])
  return {
    state: ok(board)?.state,
    objectives: ok(objectives.data),
    economy: ok(economy.data),
    flags: ok(flags.data),
    habits: ok(habits.data),
    accuracy,
    matchup: ok(matchup.data),
  }
}
