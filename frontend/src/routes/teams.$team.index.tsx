import { createFileRoute } from '@tanstack/react-router'
import { useDraftHabits } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Share } from '@/components/shared/count'
import { TileGrid } from '@/components/start/feature-tile'
import { GapList, useStartSearch } from '@/components/start/start-blocks'
import {
  BriefTile,
  CounterTile,
  DraftTile,
  EconomyTile,
  JungleTile,
  MapTile,
  MatchupTile,
  ObjectivesTile,
  PlayersTile,
} from '@/components/start/start-tiles'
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
      {!habits.isPending && (
        <GapList>
          {h && <TheirDraft h={h} />}
          <h2 className="mt-8 text-section font-semibold">Tools</h2>
          <TileGrid>
            <DraftTile />
            <CounterTile />
            <BriefTile />
            <PlayersTile />
            <ObjectivesTile />
            <JungleTile />
            <EconomyTile />
            <MapTile />
            <MatchupTile />
          </TileGrid>
        </GapList>
      )}
    </>
  )
}
