import { createFileRoute } from '@tanstack/react-router'
import type { Jungle as JungleOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2 } from '@/components/scout/section'
import { BarRows, Kpi, KpiStrip, VerdictBand } from '@/components/scout/viz'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/jungle')({ component: Jungle })

function Jungle() {
  const { team, window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead answer={o && { value: o.scope.window, games: o.scope.played }} />
      <LolFilters answer={o?.scope} />
      <Status pending={q.isPending} res={q.data} />
      {o && (o.jungle ? <Body j={o.jungle} /> : <p className="mt-4 text-muted-foreground">Too few games to say where their jungler starts.</p>)}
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
        items={solid(j.team) ? [{ lead: `Their jungler started on the top half in ${percent(j.team)}% of games.`, rest: <>Top-half starts: <RateText rate={j.team} />. Past games did not reliably predict later ones in our test, so treat it as history.</> }] : []}
        empty="Too few games to say where their jungler starts."
      />
      <KpiStrip>
        <Kpi label="Their jungler starts top half" rate={j.team} />
        <Kpi label="League, blue side" rate={j.league.blue} />
        <Kpi label="League, red side" rate={j.league.red} />
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Read against {j.split}, jungler position at 1:35</p>

      <Grid2>
        <Card title="Where does the jungler start?" sub="Games the jungler was on the top half at 1:35, out of games with a known start">
          <BarRows items={rows} />
        </Card>
      </Grid2>
    </>
  )
}
