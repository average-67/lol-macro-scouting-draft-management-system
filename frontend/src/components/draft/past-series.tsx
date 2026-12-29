import { useHistory } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { SeriesCards } from '@/components/history/series-cards'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinks } from '@/hooks/use-links'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'

type PastSeriesProps = { team: string; name: string }

export function PastSeries({ team, name }: PastSeriesProps) {
  const links = useLinks(team)
  const q = useHistory(team, { window: WindowKind.all })
  const matches = ok(q.data)?.matches
  const list = matches?.filter((m) => m.replay) ?? []
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      title={`Would our lists have been right about ${name}?`}
      lead="A match opens with our list for each step."
      sub="Only series our lists were scored on, from earlier games only."
    >
      {q.isPending && <Skeleton role="status" aria-label="Loading" className="late-in h-40" />}
      {q.data && !matches && <FailedNote res={q.data} />}
      {matches && list.length === 0 && <Note>No past series to replay yet.</Note>}
      {list.length > 0 && <SeriesCards matches={list} linkOf={(s) => links.match(s.key)} />}
    </Block>
  )
}
