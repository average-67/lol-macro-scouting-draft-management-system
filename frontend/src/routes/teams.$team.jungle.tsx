import { createFileRoute } from '@tanstack/react-router'
import type { Jungle as JungleOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { PageHead, Status } from '@/components/page-head/page-head'
import { Block, KpiStrip, Verdict } from '@/components/shared/layout'
import { BarList } from '@/components/shared/bars'
import { Share } from '@/components/shared/count'
import { Kpi } from '@/components/shared/viz'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { enough, percent } from '@/lib/stats/count'

export const Route = createFileRoute('/teams/$team/jungle')({
  validateSearch: pageSearch(...PAGE_KEYS.jungle),
  component: Jungle,
})

const seasonOf = (split: string) => split.match(/\d{4}$/)?.[0] ?? 'all'

function Jungle() {
  const { team } = Route.useParams()
  const { window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  const j = o?.jungle ?? undefined
  return (
    <>
      <PageHead fixed answer={j && { window: seasonOf(j.split), games: j.team.total }} />
      {j && (
        <p className="mt-3 text-label text-muted-foreground">
          Jungle starts are read per season, so the window filter does not apply here.
        </p>
      )}
      <Status pending={q.isPending} res={q.data} />
      {o &&
        (j ? (
          <Body j={j} />
        ) : (
          <p className="mt-4 text-muted-foreground">
            Too few games to say where their jungler starts.
          </p>
        ))}
    </>
  )
}

function Body({ j }: { j: JungleOut }) {
  const rows = [
    { key: 'team', label: 'Them', rate: j.team },
    { key: 'blue', label: 'League, blue side', rate: j.league.blue },
    { key: 'red', label: 'League, red side', rate: j.league.red },
  ]
  return (
    <>
      <Verdict
        lines={
          enough(j.team)
            ? [
                {
                  lead: `Their jungler started on the top half in ${percent(j.team)}% of games.`,
                  rest: (
                    <>
                      Top-half starts: <Share value={j.team} />. Past games did not reliably predict
                      later ones in our test, so treat it as history.
                    </>
                  ),
                },
              ]
            : []
        }
        empty="Too few games to say where their jungler starts."
      />
      <KpiStrip>
        <Kpi label="Their jungler starts top half" rate={j.team} />
        <Kpi label="League, blue side" rate={j.league.blue} />
        <Kpi label="League, red side" rate={j.league.red} />
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Read against {j.split}, jungler position at 1:35</p>

      <Block
        className="mt-[18px]"
        title="Where does the jungler start?"
        sub="Games the jungler was on the top half at 1:35, out of games with a known start"
      >
        <BarList items={rows} />
      </Block>
    </>
  )
}
