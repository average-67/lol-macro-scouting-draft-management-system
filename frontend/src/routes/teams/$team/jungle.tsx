import { createFileRoute } from '@tanstack/react-router'
import { useObjectives } from '@/api/generated'
import { JungleBody } from '@/components/objectives/jungle-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/jungle')({
  validateSearch: pageSearch(...PAGE_KEYS.jungle),
  component: Jungle,
})

function Jungle() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  const split = o?.jungle?.split.slice(-4)
  return (
    <>
      <PageHead
        sub={`Where the jungler starts${split ? ` in ${split}` : ''}, and which lanes get help.`}
      />
      <Status pending={q.isPending} res={q.data} />
      {o && <JungleBody o={o} />}
    </>
  )
}
