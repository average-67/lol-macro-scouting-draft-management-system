import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { TeamLayoutError } from '@/components/errors/api-down'
import { NotFound, TeamNotFound } from '@/components/errors/not-found'
import { Status } from '@/components/page-head/page-head'
import { FEATURED, pageOf } from '@/lib/nav/nav'
import { loadTeams } from '@/lib/query/load-teams'
import { renameOpponent } from '@/lib/nav/page-search'
import { TeamLayout } from '@/components/app/team-layout'

export const Route = createFileRoute('/teams/$team')({
  beforeLoad: async ({ params, context, location }) => {
    if ('opponent' in location.search)
      throw redirect({
        to: location.pathname,
        search: renameOpponent(pageOf(location.pathname), location.search),
        replace: true,
      })
    const teams = await loadTeams(context.queryClient)
    if (!teams.some((t) => t.slug === params.team)) throw notFound({ data: { team: params.team } })
  },
  pendingComponent: () => <Status pending />,
  errorComponent: TeamLayoutError,
  notFoundComponent: ({ data }) => (data ? <TeamNotFound /> : <NotFound tools={FEATURED} />),
  component: TeamLayout,
})
