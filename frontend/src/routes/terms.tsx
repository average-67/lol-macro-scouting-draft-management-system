import { createFileRoute } from '@tanstack/react-router'
import { useHealth } from '@/api/generated'
import { PageHead } from '@/components/page-head/page-head'
import { Card } from '@/components/ui/card'
import { ok } from '@/lib/query/api'
import { AUTHORS, CREDIT, dataCut, LICENCE, PLACES, riotNotice } from '@/lib/text/notices'

export const Route = createFileRoute('/terms')({ component: Terms })

function Terms() {
  const cut = ok(useHealth({ query: { staleTime: Infinity } }).data)
  return (
    <>
      <PageHead title="Terms of service" plain />
      <Card className="mt-6 max-w-[70ch] space-y-3 p-6 text-body text-muted-foreground shadow-1">
        <p>{riotNotice('Draftbook')}</p>
        <p>
          {CREDIT} {LICENCE}
        </p>
        <p>
          {AUTHORS} {PLACES} {cut && dataCut(cut)}
        </p>
      </Card>
    </>
  )
}
