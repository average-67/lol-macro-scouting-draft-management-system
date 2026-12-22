import { createFileRoute } from '@tanstack/react-router'
import { useHabits } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { HistoryList } from '@/components/history/history-list'
import { PickChip } from '@/components/shared/pick-chip'
import { HeldCalls } from '@/components/start/held-calls'
import { LeaguePresence } from '@/components/start/league-presence'
import { RepeatsList } from '@/components/start/repeats'
import { useStartSearch } from '@/components/start/start-blocks'
import { TargetBans } from '@/components/start/habits-extra'
import { TheirDraft } from '@/components/start/their-draft'
import { useRouteTeam, useTeamList } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

function Start() {
  const team = useRouteTeam() ?? ''
  const { window, side, game } = useStartSearch()
  const habits = useHabits(team, { window, side, game_number: game })
  const h = ok(habits.data)
  const name = useTeamList().name(team)
  return (
    <>
      <PageHead
        kpis
        title={`Scouting ${name}`}
        answer={h}
        games={side || game ? h?.record.games.total : undefined}
        filters={['window', 'side', 'game']}
        defaultWindow="all"
        sub="Start here: what they pick, ban and repeat, and which calls held up."
      />
      <Status pending={habits.isPending} res={habits.data} />
      {h && (
        <div className="mt-(--g) grid gap-(--g)">
          <PickChip />
          <RepeatsList h={h} />
          <HeldCalls team={team} window={h.window.key} cut={!!(side || game)} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-(--g) xl:grid-cols-[2fr_3fr]">
            <TargetBans h={h} />
            <LeaguePresence key={team} team={team} />
          </div>
          <TheirDraft h={h} />
        </div>
      )}
      <HistoryList
        key={`${team} ${window} ${side} ${game}`}
        team={team}
        window={window}
        side={side}
        game={game}
        title="Recent matches"
      />
    </>
  )
}
