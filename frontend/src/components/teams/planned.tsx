import { Link } from '@tanstack/react-router'
import { type PlannedMatch, usePlanned } from '@/api/generated'
import { Card } from '@/components/ui/card'
import { useTop } from '@/components/shared/layout/use-top'
import { useTeamList } from '@/hooks/data/use-teams'
import type { Go } from '@/lib/nav/go'
import { ok } from '@/lib/query/api'
import { shortDate } from '@/lib/text/history-text'
import { TeamBadge } from './team-badge'

const SHOWN = 4

type PlannedProps = { of?: string; linkOf: (slug: string) => Go }

export function Planned({ of, linkOf }: PlannedProps) {
  const all = ok(usePlanned().data) ?? []
  const list = of ? all.filter((m) => m.teams.some((t) => t.slug === of)) : all
  const { rows, toggle } = useTop('planned', list, SHOWN)
  if (list.length === 0) return null
  return (
    <section aria-labelledby="planned" className="mt-(--g)">
      <h2 id="planned" className="text-section font-semibold">
        Next matches
      </h2>
      <ul className="mt-3 grid gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {rows.map((m) => (
          <li key={m.starts_at + m.teams[0]!.slug}>
            <Match m={m} of={of} linkOf={linkOf} />
          </li>
        ))}
      </ul>
      {toggle}
    </section>
  )
}

function Match({ m, of, linkOf }: PlannedProps & { m: PlannedMatch }) {
  const { options } = useTeamList()
  const teams = of ? m.teams.toSorted((a) => (a.slug === of ? 1 : -1)) : m.teams
  return (
    <Card className="grid h-full content-start gap-2 p-4">
      <p className="text-caption text-muted-foreground">
        {shortDate(m.starts_at.slice(0, 10))}, {m.league}
        {m.best_of && `, best of ${m.best_of}`}
      </p>
      {teams.map(({ slug, name }) => {
        const known = options.find((o) => o.slug === slug)
        const body = (
          <>
            <TeamBadge slug={slug} tag={known?.tag ?? name.slice(0, 3)} className="size-7" />
            <span className="min-w-0 truncate font-medium">{name}</span>
          </>
        )
        return known && slug !== of ? (
          <Link
            key={slug}
            {...linkOf(slug)}
            className="row-live relative flex items-center gap-3 rounded-sm"
          >
            {body}
          </Link>
        ) : (
          <span key={slug} className="flex items-center gap-3 text-muted-foreground">
            {body}
          </span>
        )
      })}
    </Card>
  )
}
