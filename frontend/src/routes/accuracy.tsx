import { createFileRoute } from '@tanstack/react-router'
import { useReference } from '@/api/generated'
import { AccuracyBody } from '@/components/accuracy/accuracy-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/accuracy')({ component: Reference })

function Reference() {
  const q = useReference({ query: { staleTime: Infinity } })
  const r = ok(q.data)
  return (
    <>
      <PageHead title="Can you trust the draft lists?" plain />
      <p className="mt-4 text-muted-foreground">
        Each list is tested against real later games, across every team in the data.
      </p>
      <Status pending={q.isPending} res={q.data} />
      {r && <AccuracyBody r={r} />}
    </>
  )
}
