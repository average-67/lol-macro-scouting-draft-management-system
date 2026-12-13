import { createFileRoute } from '@tanstack/react-router'
import type { JungleOut } from '@/api/generated'
import { useJungle } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2 } from '@/components/scout/section'
import { BarRows, Kpi, KpiStrip, VerdictBand } from '@/components/scout/viz'
import { PageHead, Status } from '@/components/scout/shell'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/jungle')({ component: Jungle })

/** "LCS - Split 3 2026" -> "2026": the season the team's starts are counted in. */
const seasonOf = (split: string) => split.match(/\d{4}$/)?.[0] ?? 'all'

function Jungle() {
  const { team, window } = Route.useSearch()
  const q = useJungle(team, { window })
  const j = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      {/* the jungle read is one season, whatever the window: name that season instead of offering a window the answer ignores */}
      <PageHead fixed answer={j && { value: seasonOf(j.split), games: j.team.n }} />
      {j && <p className="mt-3 text-label text-muted-foreground">Jungle starts are read per season, so the window filter does not apply here.</p>}
      <Status pending={q.isPending} res={q.data} />
      {j && <Body j={j} />}
    </>
  )
}

function Body({ j }: { j: JungleOut }) {
  const rows = [
    { key: 'team', label: 'Them', rate: j.team },
    { key: 'blue', label: 'League, blue side', rate: j.league.blue },
    { key: 'red', label: 'League, red side', rate: j.league.red },
  ]
  const follow = [
    { key: 'top', label: 'Top-half start', rate: j.follow_up.top_start },
    { key: 'bottom', label: 'Bottom-half start', rate: j.follow_up.bottom_start },
  ]
  return (
    <>
      <VerdictBand
        items={solid(j.team) ? [{ lead: `Their jungler started on the top half in ${percent(j.team)}% of games.`, rest: <>Top-half starts: <RateText rate={j.team} />. Past games did not reliably predict later ones in our test, so treat it as history.</> }] : []}
        empty="Too few games to say where their jungler starts."
      />
      <KpiStrip>
        <Kpi label="Their jungler starts top half" rate={j.team} />
        <Kpi label="League, blue side" rate={j.league.blue} />
        <Kpi label="League, red side" rate={j.league.red} />
        <Kpi label="Top start, scuttle follows bottom" rate={j.follow_up.top_start} />
        <Kpi label="Bottom start, scuttle follows top" rate={j.follow_up.bottom_start} />
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Read against {j.split}, jungler position at 1:35</p>

      <Grid2>
        <Card title="Where does the jungler start?" sub="Games the jungler was on the top half at 1:35, out of games with a known start">
          <BarRows items={rows} />
        </Card>
        <Card title="Where does the first scuttle follow?" sub="League junglers in the same season: how often the first scuttle was on the other half of the map">
          <BarRows items={follow} tone="chart-3" />
        </Card>
      </Grid2>
    </>
  )
}
