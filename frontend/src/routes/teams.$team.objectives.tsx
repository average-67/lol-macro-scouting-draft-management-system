import { createFileRoute } from '@tanstack/react-router'
import { useObjectives } from '@/api/generated'
import { Body } from '@/components/objectives/objectives-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { detailNote } from '@/lib/text/format'

export const Route = createFileRoute('/teams/$team/objectives')({
  validateSearch: pageSearch(...PAGE_KEYS.objectives),
  component: Objectives,
})

function Objectives() {
  const { team } = Route.useParams()
  const { window, side } = Route.useSearch()
  const q = useObjectives(team, { window, side })
  const o = ok(q.data)
  return (
    <>
      <PageHead
        answer={o}
        filters={['window', 'side']}
        sub={
          <>
            Which objectives they take first, how early, and what they do next.{' '}
            {!side && o?.turrets[0] && detailNote(o.turrets[0].took.total, o.games)}
          </>
        }
      />
      <Status pending={q.isPending} res={q.data} />
      {o && <Body o={o} />}
    </>
  )
}
