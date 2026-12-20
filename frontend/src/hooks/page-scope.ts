import { useFilters, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/nav/window'
import { usePageSearch, useRouteTeam, useScouting } from './use-teams'

/** What an answer says about its window: the window it counted and the team's games in it. */
export type Answer = { window: string; games: number }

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
  const where = windowLabel(fd.window ?? window ?? '', fd)
  return (slug) =>
    ok.has(slug)
      ? undefined
      : `No games for ${name(slug)} in ${where}${season ? ` or ${windowLabel(season)}` : ''}`
}

export function useScope(answer?: Answer | null, games?: number, fixed?: boolean) {
  const { search, f, window } = useScouting()
  const used = answer?.window ?? window
  const count = games ?? answer?.games
  const asked =
    search.window && !fixed
      ? f?.windows?.find((w) => w.value === window || w.also?.includes(window))
      : undefined
  const swapped = !!answer && !!asked && ![asked.value, ...(asked.also ?? [])].includes(used)
  return {
    window: used,
    games: count,
    line: [windowLabel(used, f), count === undefined ? undefined : `${count} games`]
      .filter(Boolean)
      .join(', '),
    note: swapped
      ? `Using ${windowLabel(used, f)}: ${windowLabel(window, f)} has too few games for this team or the opponent.`
      : undefined,
  }
}
