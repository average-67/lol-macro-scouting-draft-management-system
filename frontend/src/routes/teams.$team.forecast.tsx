import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useHistory, useReplay } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { FailedNote } from '@/components/errors/failed-note'
import { CallDraft } from '@/components/forecast/call-draft'
import { ScoreTile } from '@/components/forecast/score-tile'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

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
              {!series && <Note>No past series to call yet.</Note>}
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
            <ScoreTile team={team} mark="crown" />
          </Tile>
          <Tile id="series" span={4}>
            <LastMatches
              mark="nexus"
              title="Which series?"
              lead="Pick a past series to call."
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
