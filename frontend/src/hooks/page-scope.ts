import { useFilterValues, useTeams } from '@/api/generated'
import type { Window } from '@/api/generated'
import { windowLabel } from '@/lib/nav/window'
import { usePageSearch, useRouteTeam } from './use-teams'

/** What an answer says about its window: the window it counted and the team's games in it. */
export type Answer = { window: Window | string; games: number }

export type OffReason = (slug: string) => string | undefined

/** `fallback`: the window the page uses when the URL names none (the picker must match the answer). */
export function useOpponentOff(fallback?: string): OffReason | undefined {
  const team = useRouteTeam() ?? ''
  const { window } = usePageSearch()
  const teams = useTeams()
  const f = useFilterValues(team, { window: window ?? fallback }, { query: { enabled: !!team } })
  const fd = f.data?.status === 200 ? f.data.data : undefined
  if (!fd?.opponents) return undefined
  const ok = new Set(fd.opponents.map((o) => o.value))
  const name = (slug: string) =>
    (teams.data?.status === 200 ? teams.data.data.find((t) => t.slug === slug)?.name : undefined) ??
    slug
  const where = windowLabel(fd.window)
  return (slug) => (ok.has(slug) ? undefined : `No games for ${name(slug)} in ${where}`)
}
