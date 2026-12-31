import { createFileRoute } from '@tanstack/react-router'
import { useTeamChampions } from '@/api/generated'
import { ChampionsBody } from '@/components/champions/champions-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { EmptyState } from '@/components/shared/layout/section'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/champions')({
  validateSearch: pageSearch(...PAGE_KEYS.champions),
  component: Champions,
})

function Champions() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useTeamChampions(team, { window: window ?? WindowKind.all })
  const c = ok(q.data)
  return (
    <>
      <PageHead
        answer={c}
        filters={['window']}
        sub="Choose a champion to see how they play it: who, when, with whom and with which items."
      />
      <Status pending={q.isPending} res={q.data} />
      {c && c.champions.length === 0 && <EmptyState what="No champion on record in this window" />}
      {c && c.champions.length > 0 && <ChampionsBody c={c} team={team} />}
    </>
  )
}
