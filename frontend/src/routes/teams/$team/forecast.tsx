import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type HistorySeries, useHistory, useReplay } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { FailedNote } from '@/components/errors/failed-note'
import { CallDraft } from '@/components/forecast/call-draft'
import { ScoreTile } from '@/components/forecast/score-tile'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Block, Note } from '@/components/shared/layout/block'
import { EmptyState } from '@/components/shared/layout/section'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/data/use-teams'
import { pageSearch, PAGE_KEYS, type PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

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
  const pick = (key?: string) =>
    key && void navigate({ to: '.', search: { ...search, series: key }, replace: true })
  return (
    <>
      <PageHead
        sub={`Call what ${name(team)} bans and picks in a past series, before you see it.`}
      />
      {!matches && <Status pending={index.isPending} res={index.data} />}
      {matches && (
        <Bento page="forecast">
          <Tile id="call" span={8} tall>
            <Block
              mark="sword"
              title={
                series
                  ? `What did ${name(team)} draft against ${name(series.opponent)}?`
                  : 'Can you call their draft?'
              }
              lead="Name a champion for each step, then see it beside ours."
              sub={`Our five come from ${name(team)}'s earlier games only. Both sides know the draft so far and the role of the next pick.`}
            >
              {missing && <NoSeries series={search.series!} team={name(team)} />}
              {!series && !missing && <Note>No past series to call yet.</Note>}
              {series && one.isPending && (
                <Skeleton role="status" aria-label="Loading" className="late-in h-160" />
              )}
              {one.data && !replay && <FailedNote res={one.data} />}
              {series && replay && replay.key === series.key && (
                <CallDraft
                  key={replay.key}
                  replay={replay}
                  series={series}
                  matches={matches}
                  team={team}
                  teams={[name(team), name(series.opponent)]}
                  vs={search.vs}
                />
              )}
            </Block>
          </Tile>
          <Tile id="score" span={4}>
            <ScoreTile
              team={team}
              mark="crown"
              anyOrder="In any order, a ban counts when it came with their other bans of that round."
            />
          </Tile>
          <Tile id="series" span={4}>
            <LastMatches
              mark="nexus"
              title="Which series?"
              lead="Press a past series to call it."
              matches={list}
              open={series?.key}
              onOpen={pick}
            />
          </Tile>
        </Bento>
      )}
    </>
  )
}
