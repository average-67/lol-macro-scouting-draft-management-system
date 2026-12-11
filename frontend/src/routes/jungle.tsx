import { createFileRoute } from '@tanstack/react-router'
import type { JungleOut } from '@/api/generated'
import { useJungle } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { BarRows, Kpi, KpiStrip, TableWrap, VerdictBand } from '@/components/scout/viz'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { solid } from '@/lib/rate'

export const Route = createFileRoute('/jungle')({ component: Jungle })

function Jungle() {
  const { team, window } = Route.useSearch()
  const q = useJungle(team, { window })
  const j = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <LolFilters kinds={['window']} />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {j && <Body j={j} />}
    </>
  )
}

const VERDICT = {
  more_top: 'Their jungler starts on the top half of the map more often than the league.',
  more_bottom: 'Their jungler starts on the bottom half of the map more often than the league.',
  like_league: 'Their jungler starts where the league does: no side to plan around.',
} as const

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
        kicker="Plan for"
        items={solid(j.team) ? [{ lead: VERDICT[j.verdict], rest: <>Top-half starts: <RateText rate={j.team} />. A verdict needs 30+ games in the season and a gap the league's other teams do not show.</> }] : []}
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

      <Section title="Numbers" sub="Same counts as the charts">
        <TableWrap>
          <table className="w-full min-w-[420px] border-collapse">
            <tbody>
              {[...rows, ...follow.map((f) => ({ ...f, label: `${f.label}, first scuttle on the other half` }))].map((r) => (
                <Row key={r.key} label={r.label} rate={r.rate} />
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>
    </>
  )
}

function Row({ label, rate }: { label: string; rate: JungleOut['team'] }) {
  return (
    <tr className="h-9 border-b border-border row-live">
      <td>{label}</td>
      <td className="text-right">
        <RateText rate={rate} />
      </td>
    </tr>
  )
}
