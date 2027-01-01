import { useEffect } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import type { AccuracyOut } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { shown, tabOfKind, TABS, usedAs } from '@/components/accuracy/accuracy-data'
import { GamesTested, HowWeCheck, Scoreboard } from '@/components/accuracy/accuracy-method'
import { CheckCard, HistoryCard, TabGroup } from '@/components/accuracy/accuracy-sections'
import { Block } from '@/components/shared/layout/block'
import { WhereWeMiss } from '@/components/accuracy/where-we-miss'
import { useAccuracyTable } from '@/hooks/data/use-accuracy'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const { q, data } = useAccuracyTable()
  return (
    <>
      <PageHead
        title="Accuracy"
        sub="How often our calls were right on later games they had not seen."
      />
      <Status pending={q.isPending} res={q.data} />
      {data && <Body r={data} />}
    </>
  )
}

function Body({ r }: { r: AccuracyOut }) {
  const rows = r.rows.filter(shown)
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  if (r.rows.length === 0)
    return (
      <div className="mt-(--g)">
        <Block
          mark="level"
          title="No tests for this database yet"
          lead="Run the evaluation on it, then reload this page."
        >
          <code>uv run lol-draft evaluate</code>
        </Block>
      </div>
    )
  return (
    <div className="mt-(--g) grid gap-(--g) [&_section]:[content-visibility:visible]">
      <HowWeCheck />
      <GamesTested />
      <Scoreboard rows={rows} />
      <WhereWeMiss steps={r.steps} />
      {TABS.map((t) => {
        const mine = usedAs(rows, 'call').filter((x) => tabOfKind(x.kind) === t.key)
        return mine.length > 0 ? <TabGroup key={t.key} tab={t} rows={mine} /> : null
      })}
      <HistoryCard rows={usedAs(rows, 'history')} />
      <CheckCard rows={usedAs(rows, 'check')} />
    </div>
  )
}
