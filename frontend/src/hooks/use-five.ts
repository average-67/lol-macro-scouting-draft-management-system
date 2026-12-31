import { type Player, usePlayers } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useScouting } from './use-teams'

export function useFive() {
  const { slug = '', window, search } = useScouting()
  const roster = usePlayers(slug, { window, side: search.side }, { query: { enabled: !!slug } })
  return roster.isPending ? undefined : (ok(roster.data)?.players ?? [])
}

export const mainOf = (five?: Player[], who?: string | null) =>
  five?.find((p) => p.name === who || p.role === who)?.champions[0]?.champion
