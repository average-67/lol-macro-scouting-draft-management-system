import { createFileRoute } from '@tanstack/react-router'
import type { AccuracyOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { shown, tabOfKind, TABS, tally } from '@/components/accuracy/accuracy-data'
import { RecordCard, TabGroup } from '@/components/accuracy/accuracy-sections'
import { ClaimLookup } from '@/components/accuracy/claim-lookup'
import { Card } from '@/components/ui/card'
import { useAccuracyTable } from '@/hooks/use-accuracy'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const { q, data } = useAccuracyTable()
  return (
    <>
      <PageHead title="Accuracy" />
      <Status pending={q.isPending} res={q.data} />
      {data && <Body r={data} />}
      <ClaimLookup />
    </>
  )
}

function Body({ r }: { r: AccuracyOut }) {
  const rows = r.rows.filter(shown)
  const { good, total } = tally(rows)
  return (
    <>
      <Card asChild className="mt-(--g) p-(--g) shadow-1">
        <section>
          <p>
            We hide later games, make each call from the earlier ones, then count how often it held.
            Each call is set against a plain guess on the same tries.
          </p>
          <p className="mt-2 font-medium">
            {good} of {total} calls did better than a guess.
          </p>
        </section>
      </Card>
      <div className="mt-(--g) grid gap-(--g)">
        {TABS.map((t) => {
          const mine = rows.filter((x) => tabOfKind(x.kind) === t.key)
          return mine.length > 0 ? <TabGroup key={t.key} tab={t} rows={mine} /> : null
        })}
      </div>
      <RecordCard kinds={r.history_only} />
    </>
  )
}
