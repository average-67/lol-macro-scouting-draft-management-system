import { createFileRoute } from '@tanstack/react-router'
import { AccuracyResult, type AccuracyOut } from '@/api/generated'
import { ClaimLookup } from '@/components/accuracy/claim-lookup'
import {
  HeldBlock,
  SummaryStrip,
  HistoryBlock,
  TooFewBlock,
} from '@/components/accuracy/accuracy-sections'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Grid2 } from '@/components/shared/layout'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { useAccuracyTable } from '@/hooks/use-accuracy'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const { q, data } = useAccuracyTable()
  return (
    <>
      <PageHead
        title="How sure are we?"
        sub="Each call is tested against real later games, across every team in the data."
      />
      <Status pending={q.isPending} res={q.data} />
      {data && <Body r={data} />}
      <ClaimLookup />
    </>
  )
}

function Body({ r }: { r: AccuracyOut }) {
  const by = (result: AccuracyResult) => r.rows.filter((x) => x.result === result)
  const held = by(AccuracyResult.holds_up)
  const tooFew = by(AccuracyResult.too_few_games).length
  const tested = r.rows.length - tooFew
  return (
    <>
      <VerdictLines
        lines={[
          {
            lead: `${held.length} of ${tested} tested calls held up on games the rule never saw.`,
            rest: `The other tested calls are shown as what happened, not as a forecast.${tooFew > 0 ? ` ${tooFew} of ${r.rows.length} calls ${tooFew === 1 ? 'has' : 'have'} too few games to test.` : ''}`,
          },
        ]}
        empty="No test results yet."
      />
      <SummaryStrip rows={r.rows} />
      <Grid2>
        <HeldBlock rows={held} />
        <HistoryBlock rows={by(AccuracyResult.record_only)} kinds={r.history_only} />
      </Grid2>
      <TooFewBlock rows={by(AccuracyResult.too_few_games)} />
    </>
  )
}
