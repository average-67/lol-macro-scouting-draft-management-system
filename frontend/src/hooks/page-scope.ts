import { useFilters, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/nav/window'
import { usePageSearch, useRouteTeam } from './use-teams'

export type OffReason = (slug: string) => string | undefined

export function useOpponentOff(): OffReason | undefined {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const teams = useTeams()
  const f = useFilters(team, { window }, { query: { enabled: !!team } })
  const fd = f.data?.status === 200 ? f.data.data : undefined
  const season = window
    ? undefined
    : (fd?.windows ?? [])
        .filter((w) => w.kind === 'season')
        .map((w) => w.value)
        .sort()
        .at(-1)
  const s = useFilters(team, { window: season }, { query: { enabled: !!team && !!season } })
  const sd = s.data?.status === 200 ? s.data.data : undefined
  if (!fd?.opponents || (season && !sd?.opponents)) return undefined
  const ok = new Set([...fd.opponents, ...(sd?.opponents ?? [])].map((o) => o.team))
  const name = (slug: string) =>
    (teams.data?.status === 200 ? teams.data.data.find((t) => t.slug === slug)?.name : undefined) ??
    slug
  const where = windowLabel(fd.scope.window ?? window ?? '', fd)
  return (slug) =>
    ok.has(slug)
      ? undefined
      : `No games for ${name(slug)} in ${where}${season ? ` or ${windowLabel(season)}` : ''}`
}
