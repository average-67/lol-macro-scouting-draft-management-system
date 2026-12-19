import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { setApiDown, TeamLayoutError } from '@/components/errors/api-down'
import { PageHead } from '@/components/page-head/page-head'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/use-teams'
import { isPage, type PageName, pickTarget } from '@/lib/nav/nav'
import { pageSearch } from '@/lib/nav/page-search'
import { loadTeams } from '@/lib/query/load-teams'

const everyFilter = pageSearch('window', 'vs', 'side', 'game', 'gone')

export const Route = createFileRoute('/teams/')({
  validateSearch: (raw: Record<string, unknown>) => {
    const from = typeof raw.from === 'string' ? raw.from : undefined
    return {
      ...everyFilter(raw),
      ...(from && isPage(from.slice(1)) ? { from: from as `/${PageName}` } : {}),
    }
  },
  beforeLoad: async ({ context }) => {
    await loadTeams(context.queryClient)
  },
  errorComponent: TeamLayoutError,
  component: Teams,
})

function Teams() {
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const all = useTeamList().options
  useEffect(() => setApiDown(false), [])

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead title="Who are you preparing for?" plain />
      <p className="mt-4 text-muted-foreground">Every page then scouts this team.</p>
      <section aria-label="Pick a team to scout" className="mt-4">
        <TeamList
          teams={all}
          onPick={(team) =>
            navigate(pickTarget(team, from && (from.slice(1) as PageName), filters))
          }
        />
      </section>
    </div>
  )
}
