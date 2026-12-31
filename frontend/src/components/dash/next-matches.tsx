import { Link } from '@tanstack/react-router'
import { usePlanned } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { useTop } from '@/components/shared/layout/use-top'
import { TeamBadge } from '@/components/teams/team-badge'
import { useTeamList } from '@/hooks/data/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { shortDate } from '@/lib/text/history-text'

const SHOWN = 4

export function useNextMatches(team: string) {
  const all = ok(usePlanned().data) ?? []
  return all.flatMap((m) => {
    const against = m.teams.find((t) => t.slug !== team)
    return against && m.teams.some((t) => t.slug === team) ? [{ ...m, against }] : []
  })
}

type NextMatchesProps = { team: string; matches: ReturnType<typeof useNextMatches> }

export function NextMatches({ team, matches }: NextMatchesProps) {
  const { options } = useTeamList()
  const { rows, button } = useTop('planned', matches, SHOWN)
  return (
    <Block
      mark="sword"
      title="Who do they play next?"
      lead="Press a match for the head to head."
      aside={button}
    >
      <ul className="grid gap-3 @md:grid-cols-2 @4xl:grid-cols-4">
        {rows.map(({ starts_at, league, best_of, against: { slug, name } }) => (
          <li key={starts_at + slug}>
            <Link
              {...teamTarget(team, 'matchup', { vs: slug })}
              className="tap flex h-full items-center gap-3 rounded-md bg-raised p-3 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <TeamBadge
                slug={slug}
                tag={options.find((o) => o.slug === slug)?.tag ?? name.slice(0, 3)}
                className="size-10"
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{name}</span>
                <span className="block text-caption text-muted-foreground">
                  {shortDate(starts_at.slice(0, 10))}, {league}
                  {best_of && `, best of ${best_of}`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Block>
  )
}
