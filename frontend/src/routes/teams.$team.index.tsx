import { createFileRoute } from '@tanstack/react-router'
import { useDraftHabits, useReference } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { RateText } from '@/components/shared/rate'
import { TileGrid } from '@/components/start/feature-tile'
import {
  GapList,
  HeldStrip,
  SureCards,
  useGap,
  useStartSearch,
} from '@/components/start/start-blocks'
import { heldItems, latest, sureCards } from '@/components/start/start-findings'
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
import { useChooseTeam } from '@/components/teams/team-dialog'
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
  const ref = useReference({ query: { staleTime: Infinity } })
  const h = ok(habits.data)
  const r = ok(ref.data)
  const cards = h ? sureCards(h, r) : []
  const choose = useChooseTeam()
  const name = useTeamList().name(team)
  return (
    <>
      <PageHead
        title={`Scouting ${name}`}
        answer={h?.scope}
        filters={['window', 'vs', 'side', 'game']}
        defaultWindow="all"
        quick
      >
        {h && (
          <span className="text-label text-muted-foreground">
            Won <RateText rate={h.record.games} />
          </span>
        )}
        <button
          type="button"
          onClick={choose}
          className="rounded-md border border-border px-3 py-1.5 text-label font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          Change team
        </button>
      </PageHead>
      <Status pending={habits.isPending || ref.isPending} res={habits.data} />
      {!habits.isPending && !ref.isPending && (
        <GapList>
          <SureCards cards={cards} />
          <NoCards empty={!!h && cards.length === 0} />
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
          <HeldStrip
            items={heldItems(r)}
            note={`Every team's real drafts in ${latest(r)}, checked against our lists and against a plain list of the most common champions.`}
          />
        </GapList>
      )}
    </>
  )
}

function NoCards({ empty }: { empty: boolean }) {
  const { window } = Route.useSearch()
  const navigate = Route.useNavigate()
  useGap(
    'sure',
    empty
      ? {
          title: "What we're sure of",
          reason: 'No pick or ban of theirs reaches 30% of 10 or more games here.',
          fix:
            window && window !== 'all'
              ? {
                  label: 'Try all games',
                  run: () => navigate({ search: (s) => ({ ...s, window: undefined }) }),
                }
              : undefined,
        }
      : undefined,
  )
  return null
}
