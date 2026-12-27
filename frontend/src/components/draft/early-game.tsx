import { Link } from '@tanstack/react-router'
import { useObjectives } from '@/api/generated'
import { Status } from '@/components/page-head/page-head'
import { FIRST } from '@/components/objectives/objective-data'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { Card } from '@/components/ui/card'
import { useDetail } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'

const PAGES = [
  ['/teams/$team/objectives', 'Objectives'],
  ['/teams/$team/maps', 'Vision and fights'],
  ['/teams/$team/jungle', 'Jungle'],
] as const

type EarlyGameProps = { team: string; name: string; window?: string }

export function EarlyGame(props: EarlyGameProps) {
  return useDetail(props.team) ? <Early {...props} /> : null
}

function Early({ team, name, window }: EarlyGameProps) {
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  if (!o) return <Status pending={q.isPending} res={q.data} />
  const wards = o.vision_before?.find((v) => v.objective === 'dragon')
  return (
    <section aria-labelledby="early-game">
      <Card className="mt-(--g) flex flex-wrap items-baseline justify-between gap-x-4 px-(--g) py-3">
        <h2 id="early-game" className="text-lg leading-6 font-bold">
          What does {name} do early?
        </h2>
        <p className="flex flex-wrap gap-x-4 text-label">
          {PAGES.map(([to, label]) => (
            <Link key={to} to={to} params={{ team }} search={{ window }} className="underline">
              {label}
            </Link>
          ))}
        </p>
      </Card>
      <KpiStrip>
        {o.jungle && (
          <Kpi label="Jungler starts top side" rate={o.jungle.team} note="This season, a record" />
        )}
        {o.first_takes.map((s) => (
          <Kpi
            key={s.first}
            label={`First ${FIRST[s.first]}`}
            rate={s.took}
            leaguePct={s.league ? 100 * s.league.share : undefined}
          />
        ))}
        <Kpi
          label="First turret"
          rate={o.first_turret.took}
          leaguePct={o.first_turret.league ? 100 * o.first_turret.league.share : undefined}
        />
        {wards && <Kpi label="Control ward before dragon" rate={wards.with_ward} unit="dragons" />}
      </KpiStrip>
    </section>
  )
}
