import { createFileRoute } from '@tanstack/react-router'
import { useItems } from '@/api/generated'
import { ItemsBody } from '@/components/items/items-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/items')({
  validateSearch: pageSearch(...PAGE_KEYS.items),
  component: Items,
})

function Items() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useItems(team, { window })
  const i = ok(q.data)
  return (
    <>
      <PageHead
        answer={i}
        detail={i && Math.max(0, ...i.players.map((p) => p.first_item_games.total))}
        filters={['window']}
        sub="Choose an item to see who builds it, and how early."
      />
      <Status pending={q.isPending} res={q.data} />
      {i && <ItemsBody i={i} />}
    </>
  )
}
