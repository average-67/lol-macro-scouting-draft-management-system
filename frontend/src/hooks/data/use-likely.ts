import { useFilterValues, usePlanned } from '@/api/generated'
import { useTeamList } from '@/hooks/data/use-teams'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { likelyOpponents } from '@/lib/teams/likely'
import { shortDate } from '@/lib/text/history-text'

export function useLikely(team: string) {
  const { options } = useTeamList()
  const met = ok(useFilterValues(team, { window: ALL_GAMES }).data)?.opponents
  const booked = (ok(usePlanned().data) ?? []).flatMap((m) =>
    m.teams.some((t) => t.slug === team)
      ? m.teams
          .filter((t) => t.slug !== team)
          .map(({ slug }) => ({ slug, why: shortDate(m.starts_at.slice(0, 10)) }))
      : [],
  )
  if (!met) return []
  return likelyOpponents(team, options, new Map(met.map((o) => [o.value, o.games])), booked)
}
