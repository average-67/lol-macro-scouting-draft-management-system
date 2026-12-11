import { createFileRoute } from '@tanstack/react-router'
import type { JungleOut } from '@/api/generated'
import { useJungle } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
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
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        Read against {j.split}, jungler position at 1:35
      </p>

      {solid(j.team) && (
        <Section title="Plan for">
          <p className="border-y border-border py-2.5 text-muted-foreground">
            <b className="mr-1.5 font-semibold text-foreground">{VERDICT[j.verdict]}</b>
            Top-half starts: <RateText rate={j.team} />
          </p>
          <p className="mt-2 text-label text-faint">A verdict needs 30+ games in the season and a gap the league's other teams do not show.</p>
        </Section>
      )}

      <Section title="Where the jungler starts" sub="Games the jungler was on the top half at 1:35, out of games with a known start">
        <table className="w-full border-collapse">
          <tbody>
            <Row label="Them, season in scope" rate={j.team} />
            <Row label="League on blue side" rate={j.league.blue} />
            <Row label="League on red side" rate={j.league.red} />
          </tbody>
        </table>
      </Section>

      <Section title="Where the first scuttle follows" sub="League junglers in the same season: how often the first scuttle was on the other half of the map">
        <table className="w-full border-collapse">
          <tbody>
            <Row label="Top-half start, first scuttle on the bottom side" rate={j.follow_up.top_start} />
            <Row label="Bottom-half start, first scuttle on the top side" rate={j.follow_up.bottom_start} />
          </tbody>
        </table>
      </Section>
    </>
  )
}

function Row({ label, rate }: { label: string; rate: JungleOut['team'] }) {
  return (
    <tr className="h-9 border-b border-border hover:bg-accent">
      <td>{label}</td>
      <td className="text-right">
        <RateText rate={rate} />
      </td>
    </tr>
  )
}
