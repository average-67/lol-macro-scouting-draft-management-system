import { createFileRoute } from '@tanstack/react-router'
import { useHealth } from '@/api/generated'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { usePlaces } from '@/hooks/use-place'
import { APP } from '@/lib/game/app'
import { ok } from '@/lib/query/api'
import {
  AUTHORS,
  CREDIT,
  dataCut,
  GRID_LINE,
  gridNotice,
  LICENCE,
  placesCredit,
  riotNotice,
} from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = ok(useHealth({ query: { staleTime: Infinity } }).data)
  const places = usePlaces()
  return (
    <>
      <PageHead title="Terms of service" />
      <Card className="mt-6 max-w-[70ch] space-y-3 p-6 text-body text-muted-foreground shadow-1">
        <p>{riotNotice(APP.name)}</p>
        <p>
          {CREDIT} {LICENCE}
        </p>
        <p>
          {GRID_LINE}. {gridNotice(APP.name)}
        </p>
        <p>
          {AUTHORS} {places && placesCredit(places)} {cut && dataCut(cut)}
        </p>
      </Card>
    </>
  )
}
