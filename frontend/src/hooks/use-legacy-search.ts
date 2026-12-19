import { useLocation, useNavigate } from '@tanstack/react-router'
import { FALLBACK_TEAM, pageOf, teamTarget } from '@/lib/nav/nav'
import { renameOpponent, searchFor } from '@/lib/nav/page-search'
import { getSavedTeam } from '@/lib/teams/saved-team'
import { usePageSearch, useRouteTeam, useTeamList } from './use-teams'

export { useTeamOption } from './use-teams'

export type Search = {
  team: string
  window?: string
  opponent?: string
  side?: 'blue' | 'red'
  game?: number
  gone?: string
}

export function useLegacySearch(): Search {
  const team = useRouteTeam() ?? getSavedTeam() ?? FALLBACK_TEAM
  const { vs, ...rest } = usePageSearch()
  return { ...rest, team, opponent: vs }
}

export function useLegacyNavigate() {
  const navigate = useNavigate()
  const page = useLocation({ select: (l) => pageOf(l.pathname) })
  return ({ team, ...rest }: Search, options?: { replace?: boolean }) =>
    navigate({
      ...teamTarget(team, page, searchFor(page, renameOpponent(page, rest))),
      replace: options?.replace,
    })
}

export function useTeamOptions() {
  return useTeamList().options
}
