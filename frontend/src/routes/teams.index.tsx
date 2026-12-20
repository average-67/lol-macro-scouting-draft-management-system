import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { TeamLayoutError } from '@/components/errors/api-down'
import { PageHead, Status } from '@/components/page-head/page-head'
import { getSavedTeam } from '@/lib/teams/saved-team'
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
  pendingComponent: () => <Status pending />,
  errorComponent: TeamLayoutError,
  component: Teams,
})

function Teams() {
  const navigate = useNavigate()
  const { from, ...filters } = Route.useSearch()
  const all = useTeamList().options

  return (
    <div className="mx-auto max-w-[1300px]">
      <PageHead
        title="Choose the team to scout"
        sub="Pick the opponent you are preparing for. Every page then shows how they play: drafts, objectives, players and their habits, each number with the games behind it. Pick Cloud9 to scout yourselves."
        plain
      />
      <section aria-label="Pick a team to scout" className="mt-4">
        <TeamList
          teams={all}
          current={getSavedTeam() ?? undefined}
          onPick={(team) =>
            navigate(pickTarget(team, from && (from.slice(1) as PageName), filters))
          }
        />
      </section>
    </div>
  )
}
