import { createFileRoute } from '@tanstack/react-router'
import { useTeams } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Planned } from '@/components/teams/planned'
import { TeamList } from '@/components/teams/team-list'
import { useTeamList } from '@/hooks/data/use-teams'
import { pickTarget } from '@/lib/nav/nav'
import { backPage, chooseSearch } from '@/lib/nav/choose-search'

export const Route = createFileRoute('/teams/')({
  validateSearch: chooseSearch,
  component: Teams,
})

function Teams() {
  const { from, vs } = Route.useSearch()
  const q = useTeams()
  const all = useTeamList().options
  const linkOf = (team: string) => pickTarget(team, backPage(from), { vs })
  return (
    <div className="mx-auto max-w-[1300px] lg:-mb-8" data-tip-theme="neutral">
      <PageHead
        title="Choose the team to scout"
        sub="Every page then shows how it plays: drafts, objectives, players and its habits, each number with the games behind it."
      />
      <Planned linkOf={linkOf} />
      <Status pending={q.isPending} res={q.data} />
      {all.length > 0 && (
        <section aria-label="Choose a team to scout" className="mt-(--g)">
          <TeamList teams={all} linkOf={linkOf} />
        </section>
      )}
    </div>
  )
}
