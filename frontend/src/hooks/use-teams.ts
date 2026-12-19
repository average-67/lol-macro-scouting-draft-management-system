import { useMatch, useParams, useSearch } from '@tanstack/react-router'
import { useFilters, useTeams } from '@/api/generated'
import { ok } from '@/lib/query/api'
import type { PageSearch } from '@/lib/nav/page-search'
import { teamTag } from '@/lib/teams/team-tag'
import type { TeamOption } from '@/lib/teams/team-option'

export function useTeamList() {
  const list = ok(useTeams().data) ?? []
  const options: TeamOption[] = list.map((t) => {
    const [league, event] = (t.events.at(-1) ?? 'Other').split(' - ')
    return {
      slug: t.slug,
      name: t.name,
      tag: t.tag || teamTag(t.name),
      sub: t.season ? `${t.played} games in Season ${t.season}` : `${t.played} games`,
      group: league,
      region: t.region ?? undefined,
      tags: event ? [league, event] : [league],
    }
  })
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
  const filters = useFilters(slug ?? '', undefined, { query: { enabled: !!slug } })
  const f = ok(filters.data)
  const team = list.find((t) => t.slug === slug)
  const start = !!useMatch({ from: '/teams/$team/', shouldThrow: false })
  const window = search.window ?? (start ? 'all' : (f?.meta?.value ?? 'all'))
  return { slug, search, list, f, team, window }
}

export function useTeamOption(slug?: string): TeamOption | undefined {
  return useTeamList().options.find((t) => t.slug === slug)
}
