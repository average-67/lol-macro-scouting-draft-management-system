import { createFileRoute, redirect } from '@tanstack/react-router'
import { FALLBACK_TEAM, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'
import { loadTeams } from '@/lib/query/load-teams'
import { getSavedTeam } from '@/lib/teams/saved-team'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: async ({ search, context }) => {
    const rest = searchFor(undefined, renameOpponent(undefined, dropTeam(search)))
    const asked = teamOf(search)
    const saved = asked ? undefined : getSavedTeam()
    const teams = saved ? await loadTeams(context.queryClient).catch(() => undefined) : undefined
    const team =
      asked ?? (saved && (!teams || teams.some((t) => t.slug === saved)) ? saved : FALLBACK_TEAM)
    throw redirect({ ...teamTarget(team, undefined, rest), replace: true })
  },
})
