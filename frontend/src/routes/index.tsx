import { createFileRoute, redirect } from '@tanstack/react-router'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'
import { loadTeams } from '@/lib/query/load-teams'
import { Status } from '@/components/page-head/page-head'
import { getSavedTeam } from '@/lib/teams/saved-team'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: async ({ search, context }) => {
    const rest = searchFor(undefined, renameOpponent(undefined, dropTeam(search)))
    const asked = teamOf(search)
    const saved = asked ? undefined : getSavedTeam()
    const teams = saved ? await loadTeams(context.queryClient).catch(() => undefined) : undefined
    const team = asked ?? (saved && (!teams || teams.some((t) => t.slug === saved)) ? saved : null)
    throw redirect({
      ...(team ? teamTarget(team, undefined, rest) : chooseTarget(undefined, rest)),
      replace: true,
    })
  },
  pendingComponent: () => <Status pending />,
})
