import { useSearch } from '@tanstack/react-router'
import { useFilters, useTeams } from '@/api/generated'
import { windowLabel } from '@/lib/window'
import { OpponentField, type OffReason } from './team-picker'

/**
 * Why a team cannot be the opponent in the window the page reads: the API answers only for the teams `/filters` lists as `opponents`.
 * With no window in the URL, a team missing from the default patch falls back to the latest season, so either list counts.
 */
export function useOpponentOff(): OffReason | undefined {
  const { team, window } = useSearch({ from: '__root__' })
  const teams = useTeams()
  const f = useFilters(team, { window })
  const fd = f.data?.status === 200 ? f.data.data : undefined
  const season = window ? undefined : (fd?.windows ?? []).filter((w) => w.kind === 'season').map((w) => w.value).sort().at(-1)
  const s = useFilters(team, { window: season }, { query: { enabled: !!season } })
  const sd = s.data?.status === 200 ? s.data.data : undefined
  if (window?.startsWith('last-')) return () => 'Not with Last N games: pick a season, event or patch range first'
  if (!fd?.opponents || (season && !sd?.opponents)) return undefined
  const ok = new Set([...fd.opponents, ...(sd?.opponents ?? [])].map((o) => o.team))
  const name = (slug: string) => (teams.data?.status === 200 ? teams.data.data.find((t) => t.slug === slug)?.name : undefined) ?? slug
  const where = windowLabel(fd.window?.value ?? window ?? '', fd)
  return (slug) => (ok.has(slug) ? undefined : `No games for ${name(slug)} in ${where}${season ? ` or ${windowLabel(season)}` : ''}`)
}

/** The "against" team of pages that compare two teams; lives in the URL as `opponent`. It opens the same team dialog as the sidebar, with teams that have no games in the window greyed. */
export function OpponentSelect() {
  return <OpponentField off={useOpponentOff()} />
}
