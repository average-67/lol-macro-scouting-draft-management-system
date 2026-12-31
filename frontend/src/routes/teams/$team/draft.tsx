import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { HabitsOut } from '@/api/generated'
import { useHabits, useTeams } from '@/api/generated'
import { DraftRoom } from '@/components/draft/room/draft-room'
import type { Sides } from '@/components/draft/room/series-setup'
import { PageHead, Status } from '@/components/page-head/page-head'
import { DraftMore } from '@/components/draft/plan/draft-more'
import { NeedOpponent } from '@/components/teams/need-opponent'
import { useSeries } from '@/hooks/data/use-series'
import { useTeamList } from '@/hooks/data/use-teams'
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
    onUs: (v) => navigate(pickTarget(v, 'draft', { vs: search.vs })),
    onThem: (vs) => {
      rememberMyTeam(vs)
      navigate({ to: '.', search: { ...search, vs } })
    },
    auto: search.auto,
    onAuto: (auto) =>
      navigate({ to: '.', search: { ...search, auto: auto || undefined }, replace: true }),
  }
  if (!them)
    return (
      <>
        <PageHead
          answer={habits}
          sub={`Choose the opponent to plan the series of ${teams.name(us)}: what is locked, and what to ban and pick next.`}
        />
        {!pending && <NeedOpponent />}
      </>
    )
  return <DraftSeries sides={{ ...sides, them }} habits={habits} window={search.window} />
}

type DraftSeriesProps = { sides: Sides; habits?: HabitsOut; window?: string }

function DraftSeries({ sides, habits, window = 'all' }: DraftSeriesProps) {
  const { us, them, name } = sides
  const s = useSeries(us, them)
  const q = useHabits(them, { window })
  return (
    <>
      <PageHead
        answer={habits}
        sub={`Draft the series against ${name(them)}, game by game, as on stage.`}
      />
      <DraftRoom s={s} sides={sides} />
      <DraftMore
        s={s}
        us={us}
        them={them}
        name={name}
        habits={ok(q.data)}
        ours={habits}
        waiting={<Status pending={q.isPending} res={q.data} />}
      />
    </>
  )
}
