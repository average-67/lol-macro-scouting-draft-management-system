import { createFileRoute } from '@tanstack/react-router'
import type { Jungle as JungleOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { RateText } from '@/components/legacy/rate'
import { Card, Grid2 } from '@/components/legacy/section'
import { BarRows, Kpi, KpiStrip, VerdictBand } from '@/components/legacy/viz'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useLegacySearch } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { percent, solid } from '@/lib/stats/rate'

export const Route = createFileRoute('/teams/$team/jungle')({
  validateSearch: pageSearch(...PAGE_KEYS.jungle),
  component: Jungle,
})

/** "LCS - Split 3 2026" -> "2026": the season the team's starts are counted in. */
const seasonOf = (split: string) => split.match(/\d{4}$/)?.[0] ?? 'all'

function Jungle() {
  const { team, window } = useLegacySearch()
  const q = useObjectives(team, { window })
  const o = q.data?.status === 200 ? q.data.data : undefined
  const j = o?.jungle ?? undefined
  return (
    <>
      {/* the jungle read is one season, whatever the window: name that season instead of offering a window the answer ignores */}
      <PageHead fixed answer={j && { window: seasonOf(j.split), played: j.team.n }} />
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
      <VerdictBand
        items={
          solid(j.team)
            ? [
                {
                  lead: `Their jungler started on the top half in ${percent(j.team)}% of games.`,
                  rest: (
                    <>
                      Top-half starts: <RateText rate={j.team} />. Past games did not reliably
                      predict later ones in our test, so treat it as history.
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

      <Grid2>
        <Card
          title="Where does the jungler start?"
          sub="Games the jungler was on the top half at 1:35, out of games with a known start"
        >
          <BarRows items={rows} />
        </Card>
      </Grid2>
    </>
  )
}
