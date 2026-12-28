import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useHistory, useReplay } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/filter-panel'
import { CallDraft } from '@/components/forecast/call-draft'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { shortDate } from '@/lib/text/history-text'

export const Route = createFileRoute('/teams/$team/forecast')({
  validateSearch: pageSearch(...PAGE_KEYS.forecast),
  component: Forecast,
})

function Forecast() {
  const { team } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { name } = useTeamList()
  const index = useHistory(team, { window: 'all' })
  const matches = ok(index.data)?.matches
  const list = matches?.filter((m) => m.replay) ?? []
  const series =
    list.find((m) => m.key === search.series) ??
    list.find((m) => m.opponent === search.vs) ??
    list.at(0)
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
        >
          {list.length === 0 && <Note>No past series to call yet.</Note>}
          {series && (
            <div className="mb-4">
              <Select
                label="Series"
                value={series.key}
                required
                options={list.map((m) => ({
                  value: m.key,
                  label: `${shortDate(m.date)} vs ${name(m.opponent)}`,
                }))}
                onChange={(key) =>
                  navigate({ to: '.', search: { ...search, series: key }, replace: true })
                }
              />
            </div>
          )}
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
