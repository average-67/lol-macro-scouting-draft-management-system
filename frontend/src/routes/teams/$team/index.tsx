import { createFileRoute } from '@tanstack/react-router'
import { type Side, useFilterValues, useHabits, useHistory } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { NextMatches, useNextMatches } from '@/components/dash/next-matches'
import { Champions, Firsts, Five, GoldAt15 } from '@/components/dash/widgets'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Answer, useWaits } from '@/components/start/answer'
import { PictureTile } from '@/components/shared/cards/hero'
import { NextStep } from '@/components/start/versus'
import { HeldCalls } from '@/components/start/held-calls'
import { StartsBlock, SwitchBlock } from '@/components/start/openings'
import { RepeatsList } from '@/components/start/repeats'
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
  const [first, second] = (waits ?? []).map((w, i) => (
    <Tile key={i} id={`waits-${i + 1}`} span={3} tall={waits?.length === 1}>
      <PictureTile {...w} />
    </Tile>
  ))
  return (
    <>
      <PageHead
        title={`Scouting ${teams.name(team)}`}
        answer={h}
        filters={['window', 'side', 'game']}
        sub="What to ban, what they pick, and what they repeat."
      />
      <NextStep team={team} window={window} />
      <Status pending={loading} res={habits.data} />
      {h && (
        <>
          <Bento page="start" className={cn(loading && 'hidden')}>
            {us && (
              <Tile id="answer" span={waits?.length === 0 ? 9 : 6} tall narrow="row">
                <Answer team={team} window={h.window.key} games={h.games} />
              </Tile>
            )}
            {first}
            {matches.length > 0 && (
              <Tile id="matches" span={us || detail ? 3 : 12} tall={!!us || detail}>
                <LastMatches mark="nexus" matches={matches} news={news} />
              </Tile>
            )}
            {second}
            {planned.length > 0 && (
              <Tile id="next" span={12}>
                <NextMatches team={team} matches={planned} />
              </Tile>
            )}
            {detail && (
              <Tile id="firsts" span={us ? 6 : 9}>
                <Firsts h={h} team={team} side={side} everyGame={!!game} />
              </Tile>
            )}
            {detail && (
              <Tile id="gold" span={us ? 6 : 9}>
                <GoldAt15 team={team} cut={cut} />
              </Tile>
            )}
            <Tile id="differ" span={12}>
              <HeldCalls team={team} window={h.window.key} cut={!!(side || game)} />
            </Tile>
            <Tile id="champions" span={8}>
              <Champions h={h} team={team} cut={cut} />
            </Tile>
            <Tile id="repeats" span={4}>
              <RepeatsList h={h} />
            </Tile>
            <Tile id="five" span={12}>
              <Five team={team} cut={cut} />
            </Tile>
            <Tile id="starts" span={6}>
              <StartsBlock h={h} />
            </Tile>
            <Tile id="sides" span={6}>
              <SwitchBlock h={h} />
            </Tile>
          </Bento>
        </>
      )}
    </>
  )
}
