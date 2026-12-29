import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useFilterValues, useHabits, useHistory } from '@/api/generated'
import { LastMatches } from '@/components/dash/last-matches'
import { Champions, Firsts, Five, GoldAt15 } from '@/components/dash/widgets'
import { SeriesDetail } from '@/components/history/series-row'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Bento, Tile } from '@/components/shared/bento'
import { DateText } from '@/components/shared/date-text'
import { Block } from '@/components/shared/layout'
import { PickChip } from '@/components/shared/pick-chip'
import { Answer, useWaits } from '@/components/start/answer'
import { PictureTile } from '@/components/shared/hero'
import { HeldCalls } from '@/components/start/held-calls'
import { StartsBlock, SwitchBlock } from '@/components/start/openings'
import { RepeatsList } from '@/components/start/repeats'
import { useDetail, useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { changesByDay } from '@/lib/stats/changes'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const team = useRouteTeam() ?? ''
  const { window = WindowKind.all, side, game } = Route.useSearch()
  const habits = useHabits(team, { window, side, game_number: game })
  const hq = useHistory(team, { window, side })
  const matches = ok(hq.data)?.matches ?? []
  const news = changesByDay(ok(useFilterValues(team, { window }).data)?.markers ?? [])
  const [open, setOpen] = useState<string>()
  const h = ok(habits.data)
  const waits = useWaits(team, h?.window.key ?? window)
  const teams = useTeamList()
  const detail = useDetail(team)
  const series = matches.find((s) => s.key === open)
  const loading = habits.isPending || (!!h && (!waits || hq.isPending))
  const cut = { window: h?.window.key, side, game_number: game }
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
        sub="Start here: what they pick, ban and repeat, and which calls&nbsp;are&nbsp;tested."
      />
      <Status pending={loading} res={habits.data} />
      {h && (
        <>
          <div className="mt-(--g) -mb-3 empty:hidden">
            <PickChip />
          </div>
          {/* drawn out of sight until its first rows are known, so that nothing jumps */}
          <Bento page="start" className={cn(loading && 'hidden')}>
            <Tile id="answer" span={waits?.length === 0 ? 9 : 6} tall narrow="row">
              <Answer team={team} window={h.window.key} />
            </Tile>
            {first}
            {matches.length > 0 && (
              <Tile id="matches" span={3} tall>
                <LastMatches
                  mark="nexus"
                  matches={matches}
                  open={open}
                  onOpen={setOpen}
                  news={news}
                />
              </Tile>
            )}
            {second}
            {detail && (
              <Tile id="firsts" span={7}>
                <Firsts h={h} team={team} side={side} />
              </Tile>
            )}
            {detail && (
              <Tile id="gold" span={5}>
                <GoldAt15 team={team} cut={cut} />
              </Tile>
            )}
            {series && (
              <Tile id="series" span={12}>
                <Block
                  mark="sword"
                  title={`Against ${teams.name(series.opponent)}`}
                  aside={
                    <span className="xn">
                      <DateText date={series.date} />
                    </span>
                  }
                >
                  <SeriesDetail s={series} team={team} />
                </Block>
              </Tile>
            )}
            <Tile id="differ" span={12}>
              <HeldCalls team={team} window={h.window.key} cut={!!(side || game)} />
            </Tile>
            <Tile id="champions" span={7}>
              <Champions h={h} team={team} />
            </Tile>
            <Tile id="repeats" span={5}>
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
