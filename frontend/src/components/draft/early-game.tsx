import { Link } from '@tanstack/react-router'
import { useObjectives } from '@/api/generated'
import { FIRST } from '@/components/objectives/objective-data'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { ok } from '@/lib/query/api'

const PAGES = [
  ['/teams/$team/objectives', 'Objectives'],
  ['/teams/$team/maps', 'Vision and fights'],
  ['/teams/$team/jungle', 'Jungle'],
] as const

type EarlyGameProps = { team: string; name: string; window?: string }

export function EarlyGame({ team, name, window }: EarlyGameProps) {
  const o = ok(useObjectives(team, { window }).data)
  if (!o) return null
  const wards = o.vision_before?.find((v) => v.objective === 'dragon')
  return (
    <section aria-labelledby="early-game" className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="early-game" className="text-section font-semibold">
          What does {name} do early?
        </h2>
        <p className="flex flex-wrap gap-x-4 text-label">
          {PAGES.map(([to, label]) => (
            <Link key={to} to={to} params={{ team }} search={{ window }} className="underline">
              {label}
            </Link>
          ))}
        </p>
      </div>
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
