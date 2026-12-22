import { useMatch, useParams, useSearch } from '@tanstack/react-router'
import { useFilterValues, useTeams } from '@/api/generated'
import { ok } from '@/lib/query/api'
import type { PageSearch } from '@/lib/nav/page-search'
import { teamTag } from '@/lib/teams/team-tag'
import type { TeamOption } from '@/lib/teams/team-option'
import { gamesLabel } from '@/lib/text/format'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = list.map((t) => ({
    slug: t.slug,
    name: t.name,
    tag: t.tag || teamTag(t.name),
    sub: `${gamesLabel(t.all_games)} · ${t.series.total} series`,
    group: t.competition,
    country: t.country,
    region: t.region,
    tags:
      t.series.total === 0
        ? [t.competition]
        : [t.competition, `${t.series.count} of ${t.series.total} series won`],
  }))
  return { list, options, name: (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug }
}

export function useRouteTeam() {
  return useParams({ strict: false }).team
}

export function usePageSearch() {
  return useSearch({ strict: false }) as PageSearch
}

export function useScouting() {
  const slug = useRouteTeam()
  const search = usePageSearch()
  const { list } = useTeamList()
  const filters = useFilterValues(slug ?? '', undefined, { query: { enabled: !!slug } })
  const f = ok(filters.data)
  const team = list.find((t) => t.slug === slug)
  // Start and the versus pages open on all games; the draft pages on the team's meta window
  const allGames = [
    useMatch({ from: '/teams/$team/', shouldThrow: false }),
    useMatch({ from: '/teams/$team/matchup', shouldThrow: false }),
    useMatch({ from: '/teams/$team/report', shouldThrow: false }),
  ].some(Boolean)
  const window = search.window ?? (allGames ? 'all' : (f?.window.key ?? 'all'))
  return { slug, search, list, f, team, window }
}

export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}
