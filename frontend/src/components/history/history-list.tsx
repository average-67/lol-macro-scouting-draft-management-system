import { useState } from 'react'
import { useHistory } from '@/api/generated'
import { ErrorNotice } from '@/components/errors/error-notice'
import { Block } from '@/components/shared/layout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { errorOf, ok } from '@/lib/query/api'
import { SeriesRow } from './series-row'

const LIMIT = 5

type HistoryListProps = { team: string; window?: string; opponent?: string; title: string }

export function HistoryList({ team, window, opponent, title }: HistoryListProps) {
  const [more, setMore] = useState(false)
  const q = useHistory(team, { window, opponent })
  const h = ok(q.data)
  const err = errorOf(q.data)
  const matches = h?.matches ?? []
  return (
    <Block
      className="mt-(--g)"
      title={title}
      aside={
        h &&
        matches.length > 0 && (
          <span className="font-label text-caption text-faint">
            Won {h.series_record.count} of {h.series_record.total} series
          </span>
        )
      }
      sub="Counted from the recorded results, newest series first. This is history, not a forecast."
    >
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {err && <ErrorNotice code={err.code} params={err.params} />}
      {h && matches.length === 0 && (
        <p className="text-muted-foreground">No series in this window.</p>
      )}
      <ul className="overflow-hidden rounded-md">
        {(more ? matches : matches.slice(0, LIMIT)).map((s) => (
          <SeriesRow key={s.key} s={s} team={team} />
        ))}
      </ul>
      {matches.length > LIMIT && (
        <div className="mt-4 flex justify-center">
          <Button
            onClick={() => setMore(!more)}
            variant="secondary"
            className="min-h-11 px-8 text-label font-medium"
          >
            {more ? 'Show fewer' : `Show all matches (${matches.length})`}
          </Button>
        </div>
      )}
    </Block>
  )
}
