import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { HabitsOut } from '@/api/generated'
import { useChampions, useHabits, useTeams } from '@/api/generated'
import { DraftReplay } from '@/components/draft/draft-replay'
import { EarlyGame } from '@/components/draft/early-game'
import { FearlessPool } from '@/components/draft/fearless-pool'
import { ComfortLeft, Plan } from '@/components/draft/ledger'
import { PhaseTimeline } from '@/components/draft/phase-timeline'
import { ReadDraft } from '@/components/draft/read-draft'
import { Lanes, SeriesPlan } from '@/components/draft/series-card'
import { SeriesControls, type Sides } from '@/components/draft/series-controls'
import { SideColumn } from '@/components/draft/side-column'
import { WinBar } from '@/components/draft/win-chance'
import { StepPanel } from '@/components/draft/step-panel'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Block } from '@/components/shared/layout'
import { Card } from '@/components/ui/card'
import { DraftMore } from '@/components/draft/draft-more'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { useSeries } from '@/hooks/use-series'
import { useTeamList } from '@/hooks/use-teams'
import { sideOf } from '@/lib/draft/series'
import { rememberMyTeam } from '@/lib/nav/carry'
import { pickTarget } from '@/lib/nav/nav'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'

export const Route = createFileRoute('/teams/$team/draft')({
  validateSearch: pageSearch(...PAGE_KEYS.draft),
  component: DraftHelper,
})

function DraftHelper() {
  const { team: us } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const teams = useTeamList()
  const pending = useTeams().isPending
  const habits = ok(useHabits(us, { window: search.window ?? 'all' }).data)
  const them =
    search.vs !== us && teams.list.some((t) => t.slug === search.vs) ? search.vs : undefined
  const sides: Sides = {
    us,
    them: them ?? '',
    teams: teams.options,
    name: teams.name,
    onUs: (v) => navigate(pickTarget(v, 'draft', search)),
    onThem: (vs) => {
      rememberMyTeam(vs)
      navigate({ to: '.', search: { ...search, vs } })
    },
  }
  if (!them)
    return (
      <>
        <PageHead
          answer={habits}
          sub={`Pick the opponent to plan the series of ${teams.name(us)}: what is locked, and what to ban and pick next.`}
        />
        {!pending && <NeedOpponent />}
      </>
    )
  return <DraftSeries sides={{ ...sides, them }} habits={habits} window={search.window} />
}

type DraftSeriesProps = { sides: Sides; habits?: HabitsOut; window?: string }

function DraftSeries({ sides, habits, window }: DraftSeriesProps) {
  const { us, them, name } = sides
  const s = useSeries(us, them)
  const champions = useChampions({ query: { staleTime: Infinity } })
  const total = ok(champions.data)?.length ?? 0
  const next = s.live ? s.current.actions.length + 1 : 21
  const game = s.games[s.shown]
  const b = s.board
  const l = s.ledger
  const side = sideOf(s.current, us)
  const span = window ?? 'all'
  const q = useHabits(them, { window: span })
  const theirs = ok(q.data)
  return (
    <>
      <PageHead
        answer={habits}
        filters={['window']}
        sub={`How ${name(them)} drafts, then a board to plan every game of the series.`}
      />
      {theirs ? (
        <ReadDraft h={theirs} team={them} name={name(them)} />
      ) : (
        <Status pending={q.isPending} res={q.data} />
      )}
      <Block
        className="mt-(--g)"
        mark="sword"
        title={`How would a series against ${name(them)} go?`}
        lead="Set the sides, then ban and pick on the board below."
        sub="Champions picked in one game are locked for both teams in the next: Fearless draft."
      >
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <SeriesControls s={s} sides={sides} />
        </div>
        <div className="mt-3">
          <FearlessPool
            games={s.games}
            bestOf={s.bestOf}
            view={s.shown}
            onView={s.view}
            name={name}
          />
        </div>
      </Block>
      <div className="mt-(--g) grid grid-cols-2 items-start gap-(--g) lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)_minmax(0,1fr)]">
        <div data-attn="draft-board" className="contents">
          {(['blue', 'red'] as const).map((column) => (
            <SideColumn
              key={column}
              game={game}
              side={column}
              name={name}
              us={us}
              next={next}
              board={b}
              roles={s.roles}
              gameNo={s.shown + 1}
            />
          ))}
        </div>
        <Card
          className="order-first col-span-2 min-w-0 space-y-3 p-3 shadow-1 lg:order-none lg:col-span-1 lg:row-start-1 lg:col-start-2"
          data-attn="recommendations"
          data-settling={s.stale || undefined}
        >
          <WinBar win={b?.win} us={name(us)} them={name(them)} side={side} />
          <PhaseTimeline game={game} next={next} />
          <StepPanel s={s} us={us} them={them} name={name} total={total} habits={theirs} />
        </Card>
      </div>
      <div className="contents" data-settling={s.stale || s.ledgerStale || undefined}>
        <DraftMore s={s} us={us} side={side} name={name} />
        {b?.lanes && b.lanes.length > 0 && <Lanes lanes={b.lanes} />}
        {l && <Plan l={l} us={us} name={name} />}
        {l && <SeriesPlan l={l} name={name} />}
        {l && <ComfortLeft l={l} name={name} />}
      </div>
      <EarlyGame team={them} name={name(them)} window={span} />
      <DraftReplay key={them} team={them} name={name(them)} />
    </>
  )
}
