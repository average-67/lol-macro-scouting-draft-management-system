import { useFilterValues, useTeams } from '@/api/generated'
import type { Window } from '@/api/generated'
import { windowKey, windowLabel } from '@/lib/nav/window'
import { usePageSearch, useRouteTeam, useScouting } from './use-teams'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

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

export function useScope(answer?: Answer | null, games?: number, fixed?: boolean) {
  const { search, window } = useScouting()
  const used = answer?.window ?? window
  // a side or game filter narrows the figures: the window's own count would be the wrong sample
  const part = search.side
    ? `${capitalise(search.side)} side only`
    : search.game
      ? `Game ${search.game} only`
      : undefined
  const count = games ?? (part ? undefined : answer?.games)
  // a patch range may come back with its season in front: the same games, not another window
  const own = answer ? windowKey(answer.window) : window
  const swapped = !!search.window && !fixed && own !== window && !own.endsWith(`~${window}`)
  return {
    line: [windowLabel(used), part, count === undefined ? undefined : unitCount(count)]
      .filter(Boolean)
      .join(', '),
    note: swapped
      ? `Using ${windowLabel(used)}: ${windowLabel(window)} has too few games for this team or the opponent.`
      : undefined,
  }
}
