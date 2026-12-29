import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type HistorySeries, useHistory, useReplay } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/filter-panel'
import { CallDraft } from '@/components/forecast/call-draft'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Block, Note } from '@/components/shared/layout'
import { EmptyState } from '@/components/shared/section'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS, type PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { shortDate } from '@/lib/text/history-text'

export const Route = createFileRoute('/teams/$team/forecast')({
  validateSearch: pageSearch(...PAGE_KEYS.forecast),
  component: Forecast,
})

function seriesOf(list: HistorySeries[], { series, vs }: PageSearch) {
  if (series) return list.find((m) => m.key === series)
  return list.find((m) => m.opponent === vs) ?? list.at(0)
}

const isMissing = (matches?: HistorySeries[], asked?: string, found?: HistorySeries) =>
  !!matches && !!asked && !found

type NoSeriesProps = { series: string; team: string }

const NoSeries = ({ series, team }: NoSeriesProps) => (
  <EmptyState
    what="This series is not in the data"
    why={`No past series ${series} of ${team} to call.`}
  />
)

function Forecast() {
  const { team } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { name } = useTeamList()
  const index = useHistory(team, { window: 'all' })
  const matches = ok(index.data)?.matches
  const list = matches?.filter((m) => m.replay) ?? []
  const series = seriesOf(list, search)
  const missing = isMissing(matches, search.series, series)
  const one = useReplay(team, series?.key ?? '', { query: { enabled: !!series } })
  const replay = ok(one.data)
  return (
    <>
      <PageHead
        sub={`Call what ${name(team)} bans and picks in a past series, before you see it.`}
      />
      {!matches && <Status pending={index.isPending} res={index.data} />}
      {matches && (
        <Block
          className="mt-(--g)"
          mark="sword"
          title={`Can you read ${name(team)} better than our list?`}
          lead={`One name each: yours against the first of our five, from ${name(team)}'s earlier games only.`}
          sub="Both sides know the draft so far and the role of the next pick."
          controls={
            list.length > 0 && (
              <Select
                label="Series"
                any="Pick a series"
                value={series?.key ?? ''}
                required
                options={list.map((m) => ({
                  value: m.key,
                  label: `${shortDate(m.date)} vs ${name(m.opponent)}`,
                }))}
                onChange={(key) =>
                  navigate({ to: '.', search: { ...search, series: key }, replace: true })
                }
              />
            )
          }
        >
          {list.length === 0 && <Note>No past series to call yet.</Note>}
          {missing && <NoSeries series={search.series!} team={name(team)} />}
          {series && one.isPending && (
            <Skeleton role="status" aria-label="Loading" className="late-in h-160" />
          )}
          {one.data && !replay && <FailedNote res={one.data} />}
          {series && replay && replay.key === series.key && (
            <CallDraft
              key={replay.key}
              replay={replay}
              series={series}
              teams={[name(team), name(series.opponent)]}
            />
          )}
        </Block>
      )}
    </>
  )
}
