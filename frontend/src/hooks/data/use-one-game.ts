import { useOneGame } from '@/api/generated'
import { ok } from '@/lib/query/api'

export function useGame(team: string, series: string, number: number) {
  const q = useOneGame(team, series, number, { query: { staleTime: Infinity } })
  return { pending: q.isPending, res: q.data, one: ok(q.data) }
}
