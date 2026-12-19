import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { FALLBACK_TEAM, isPage, teamTarget } from '@/lib/nav/nav'
import { dropTeam, renameOpponent, searchFor, teamOf } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/teams/saved-team'

const OLD_NAMES: Record<string, string> = {
  summary: 'start',
  brief: 'report',
}

export const Route = createFileRoute('/$')({
  validateSearch: (raw: Record<string, unknown>) => raw,
  beforeLoad: ({ location, search }) => {
    const path = location.pathname.replace(/\/+$/, '').slice(1).toLowerCase()
    if (path === 'reference') throw redirect({ to: '/accuracy', replace: true })
    const name = OLD_NAMES[path] ?? path
    if (name !== 'start' && !isPage(name)) throw notFound()
    const page = isPage(name) ? name : undefined
    const team = teamOf(search) ?? getSavedTeam() ?? FALLBACK_TEAM
    const rest = searchFor(page, renameOpponent(page, dropTeam(search)))
    throw redirect({ ...teamTarget(team, page, rest), replace: true })
  },
})
