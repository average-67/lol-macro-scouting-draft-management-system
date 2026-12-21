import { createFileRoute } from '@tanstack/react-router'
import { useDraftHabits } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Share } from '@/components/shared/count'
import { PickChip } from '@/components/shared/pick-chip'
import { HeldCalls } from '@/components/start/held-calls'
import { LeaguePresence } from '@/components/start/league-presence'
import { KeyFindings, RepeatsList } from '@/components/start/repeats'
import { useStartSearch } from '@/components/start/start-blocks'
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
  const habits = useDraftHabits(team, { window, side, game_number: game })
  const h = ok(habits.data)
  const name = useTeamList().name(team)
  return (
    <>
      <PageHead
        title={`Scouting ${name}`}
        answer={h}
        games={side || game ? h?.record.games.total : undefined}
        filters={['window', 'vs', 'side', 'game']}
        defaultWindow="all"
        quick
      >
        {h && (
          <span className="text-label text-muted-foreground">
            Won <Share value={h.record.games} />
          </span>
        )}
      </PageHead>
      <Status pending={habits.isPending} res={habits.data} />
      {h && (
        <div className="mt-6 grid gap-[18px]">
          <PickChip />
          <KeyFindings h={h} />
          <RepeatsList h={h} />
          <HeldCalls team={team} window={h.window.key} />
          <LeaguePresence team={team} />
          <TheirDraft h={h} />
        </div>
      )}
    </>
  )
}
