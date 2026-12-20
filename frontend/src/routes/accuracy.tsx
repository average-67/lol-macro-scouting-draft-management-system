import { createFileRoute } from '@tanstack/react-router'
import { AccuracyBody } from '@/components/accuracy/accuracy-body'
import { PageHead, Status } from '@/components/page-head/page-head'
import { useAccuracyTable } from '@/hooks/use-accuracy'

export const Route = createFileRoute('/accuracy')({ component: Accuracy })

function Accuracy() {
  const { q, data } = useAccuracyTable()
  return (
    <>
      <PageHead
        title="How sure are we?"
        sub="Each call is tested against real later games, across every team in the data."
        plain
      />
      <Status pending={q.isPending} res={q.data} />
      {data && <AccuracyBody r={data} />}
    </>
  )
}
