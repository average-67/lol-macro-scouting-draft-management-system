import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { HabitsOut } from '@/api/generated'
import { useChampions, useDraftHabits, useTeams } from '@/api/generated'
import { AllOptions } from '@/components/draft/all-options'
import { EarlyGame } from '@/components/draft/early-game'
import { FearlessPool } from '@/components/draft/fearless-pool'
import { ComfortLeft, Plan, SeriesDetail } from '@/components/draft/ledger'
import { PhaseTimeline } from '@/components/draft/phase-timeline'
import { ReadDraft } from '@/components/draft/read-draft'
import { Lanes, SeriesPlan } from '@/components/draft/series-card'
import {
  SampleNote,
  SeriesControls,
  type Sides,
  TeamFields,
} from '@/components/draft/series-controls'
import { SideColumn } from '@/components/draft/side-column'
import { WinBar, WinSteps } from '@/components/draft/win-chance'
import { StepPanel } from '@/components/draft/step-panel'
import { PageHead } from '@/components/page-head/page-head'
import { Fold } from '@/components/shared/fold'
import { Section } from '@/components/shared/section'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { useSeries } from '@/hooks/use-series'
import { useTeamList } from '@/hooks/use-teams'
import { isFinished, sideOf } from '@/lib/draft/series'
import { pickTarget } from '@/lib/nav/nav'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { rememberMyTeam, useMyTeam } from '@/lib/nav/carry'

export const Route = createFileRoute('/teams/$team/draft')({
  validateSearch: pageSearch(...PAGE_KEYS.draft),
  component: DraftHelper,
})

function DraftHelper() {
  const { team: them } = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const teams = useTeamList()
  const pending = useTeams().isPending
  const mine = useMyTeam()
  const habits = ok(useDraftHabits(them, { window: search.window }).data)
  const own = search.vs ?? mine
  const us = own && own !== them && teams.list.some((t) => t.slug === own) ? own : undefined
  const sides: Sides = {
    us: us ?? '',
    them,
    teams: teams.options,
    name: teams.name,
    onUs: (v) => {
      rememberMyTeam(v)
      navigate({ to: '.', search: { ...search, vs: v } })
    },
    onThem: (v) => navigate(pickTarget(v, 'draft', search)),
  }
  if (!us)
    return (
      <>
        <PageHead
          answer={habits}
          filters={['window']}
          sub={`Pick your team as Us to plan the series against ${teams.name(them)}: what is locked, and what to ban and pick next.`}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <TeamFields sides={sides} />
          </div>
        </PageHead>
        {!pending && <NeedOpponent />}
      </>
    )
  return <DraftSeries sides={{ ...sides, us }} habits={habits} window={search.window} />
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
  return (
    <>
      <PageHead answer={habits} filters={['window']} />
      {habits && <ReadDraft h={habits} name={name(them)} />}
      <Section title={`Draft the series against ${name(them)}`}>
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
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)_minmax(0,1fr)]">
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
          <div
            className="order-first col-span-2 min-w-0 space-y-3 lg:order-none lg:col-span-1 lg:row-start-1 lg:col-start-2"
            data-attn="recommendations"
          >
            <WinBar win={b?.win} us={name(us)} them={name(them)} side={side} />
            <PhaseTimeline game={game} next={next} />
            <StepPanel s={s} us={us} them={them} name={name} total={total} habits={habits} />
          </div>
        </div>
      </Section>
      {b?.lanes && b.lanes.length > 0 && <Lanes lanes={b.lanes} />}
      {l && <Plan l={l} us={us} name={name} />}
      {l && <SeriesPlan l={l} name={name} />}
      {l && <ComfortLeft l={l} name={name} />}
      <EarlyGame team={them} name={name(them)} window={window} />
      {b && s.live && !isFinished(s.current) && (
        <Fold title="Every option for this step">
          <AllOptions b={b} us={us} onAdd={s.add} />
        </Fold>
      )}
      {b?.win && (
        <Fold title="Win chance step by step">
          <WinSteps win={b.win} side={side} name={name} />
        </Fold>
      )}
      {l && (
        <Fold title="More on this series: sides, pools, lane answers">
          <SampleNote w={b?.window} />
          <SeriesDetail l={l} name={name} />
        </Fold>
      )}
    </>
  )
}
