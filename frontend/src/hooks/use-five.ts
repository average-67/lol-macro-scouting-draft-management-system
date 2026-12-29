import { type Player, usePlayers } from '@/api/generated'
import { ok } from '@/lib/query/api'
import { useScouting } from './use-teams'

/** The players of today with what they play, for the picture of a tile about them; undefined while they load. */
export function useFive() {
  const { slug = '', window, search } = useScouting()
  const roster = usePlayers(slug, { window, side: search.side }, { query: { enabled: !!slug } })
  return roster.isPending ? undefined : (ok(roster.data)?.players ?? [])
}

/** What a player plays most, by name or role. */
export const mainOf = (five?: Player[], who?: string | null) =>
  five?.find((p) => p.name === who || p.role === who)?.champions[0]?.champion
