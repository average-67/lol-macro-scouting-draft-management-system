import { createFileRoute } from '@tanstack/react-router'
import { type Side, useFilterValues, useHabits, useHistory } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { NextMatches, useNextMatches } from '@/components/dash/next-matches'
import { Champions, Firsts, Five } from '@/components/dash/widgets'
import { PageHead, Status } from '@/components/page-head/page-head'
import { ReadDraft } from '@/components/draft/plan/read-draft'
import { JunglerPlaces, WardPlaces } from '@/components/objectives/early/early-jungle'
import { BanImpact } from '@/components/shared/cards/ban-impact'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Answer, useWaits } from '@/components/start/answer'
import { StartOpponent } from '@/components/start/next-opponent'
import { StartKeys } from '@/components/start/start-keys'
import { topTiles } from '@/components/start/top-tiles'
import { DraftPreview } from '@/components/start/draft-preview'
import { RepeatedBans } from '@/components/start/repeats'
import { useUs } from '@/components/start/use-us'
import { useDetail, useRouteTeam, useTeamList } from '@/hooks/data/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { changesByDay } from '@/lib/stats/changes'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

type StartAsk = { team: string; window: string; side?: Side; game?: number }

function useStart({ team, window, side, game }: StartAsk) {
  const habits = useHabits(team, { window, side, game_number: game })
  const hq = useHistory(team, { window, side, game_number: game })
  const matches = ok(hq.data)?.matches ?? []
  const news = changesByDay(ok(useFilterValues(team, { window }).data)?.markers ?? [])
  const h = ok(habits.data)
  const waits = useWaits(team, h?.window.key ?? window)
  const teams = useTeamList()
  const detail = useDetail(team)
  const planned = useNextMatches(team)
  const loading = habits.isPending || (!!h && (!waits || hq.isPending))
  const cut = { window: h?.window.key, side, game_number: game }
  return { habits, h, matches, news, waits, teams, detail, planned, loading, cut }
}

function Start() {
  const team = useRouteTeam() ?? ''
  const us = useUs(team)
  const { window = ALL_GAMES, side, game } = Route.useSearch()
  const { habits, h, matches, news, waits, teams, detail, planned, loading, cut } = useStart({
    team,
    window,
    side,
    game,
  })
  return (
    <>
      <PageHead
        title={`Scouting ${teams.name(team)}`}
        answer={h}
        filters={['window', 'side', 'game']}
        sub="What to ban, what they pick, and what they repeat."
      />
      <Status pending={loading} res={habits.data} />
      {h && (
        <>
          <Bento page="start" className={cn(loading && 'hidden')}>
            {topTiles({
              answer: <Answer team={team} window={h.window.key} h={h} matches={matches} />,
              waits,
              next: !us && <StartOpponent team={team} window={window} />,
              last: matches.length > 0 && (
                <LastMatches mark="nexus" matches={matches} news={news} />
              ),
            })}
            {detail && (
              <Tile id="keys" span={12}>
                <StartKeys team={team} window={h.window.key} vs={us} />
              </Tile>
            )}
            {us && (
              <Tile id="preview" span={12}>
                <DraftPreview them={team} us={us} window={h.window.key} />
              </Tile>
            )}
            <Tile id="bans" span={6}>
              <RepeatedBans h={h} />
            </Tile>
            <Tile id="five" span={6}>
              <Five team={team} cut={cut} />
            </Tile>
            <Tile id="games" span={12}>
              <ReadDraft h={h} team={team} name={teams.name(team)} />
            </Tile>
            <Tile id="impact" span={6}>
              <BanImpact champions={h.champions} name={teams.name(team)} />
            </Tile>
            <Tile id="champions" span={6}>
              <Champions h={h} team={team} cut={cut} />
            </Tile>
            {detail && (
              <Tile id="jungle" span={4}>
                <JunglerPlaces />
              </Tile>
            )}
            {detail && (
              <Tile id="wards" span={4}>
                <WardPlaces />
              </Tile>
            )}
            {detail && (
              <Tile id="firsts" span={4}>
                <Firsts h={h} team={team} side={side} everyGame={!!game} />
              </Tile>
            )}
            {us && planned.length > 0 && (
              <Tile id="next" span={12}>
                <NextMatches team={team} matches={planned} />
              </Tile>
            )}
          </Bento>
        </>
      )}
    </>
  )
}
