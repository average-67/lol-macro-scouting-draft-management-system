import { createFileRoute, redirect } from '@tanstack/react-router'
import { chooseTarget, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'
import { Status } from '@/components/page-head/page-head'

export const Route = createFileRoute('/')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: ({ search }) => {
    const rest = searchFor(undefined, renameOpponent(undefined, dropTeam(search)))
    // `/` opens the team list; only an explicit ?team= goes straight to a team
    const team = teamOf(search)
    throw redirect({
      ...(team ? teamTarget(team, undefined, rest) : chooseTarget(undefined, rest)),
      replace: true,
    })
  },
  pendingComponent: () => <Status pending />,
})
