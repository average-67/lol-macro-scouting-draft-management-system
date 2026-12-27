import { createFileRoute } from '@tanstack/react-router'
import { useEconomy } from '@/api/generated'
import { EconomyBody } from '@/components/economy/economy-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/economy')({
  validateSearch: pageSearch(...PAGE_KEYS.economy),
  component: Economy,
})

function Economy() {
  const { team } = Route.useParams()
  const { window, side } = Route.useSearch()
  const q = useEconomy(team, { window, side })
  const e = ok(q.data)
  return (
    <>
      <PageHead
        answer={e}
        filters={['window', 'side']}
        detail={side ? undefined : e?.gd15?.games.total}
        sub="Where their gold comes from, and which lanes lead."
      />
      <Status pending={q.isPending} res={q.data} />
      {e && <EconomyBody e={e} />}
    </>
  )
}
