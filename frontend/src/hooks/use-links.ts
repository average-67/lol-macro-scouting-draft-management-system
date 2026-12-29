import type { Go } from '@/lib/nav/go'
import { type PageName, pickTarget, teamTarget } from '@/lib/nav/nav'
import { type PageSearch, searchFor } from '@/lib/nav/page-search'
import { useCarriedSearch } from './use-carried-search'
import { usePageSearch, useRouteTeam } from './use-teams'

export function useLinks(of?: string) {
  const here = useRouteTeam() ?? ''
  const team = of ?? here
  const { window } = usePageSearch()
  const { vs } = useCarriedSearch(team, true)
  const to = (page: PageName, picked: PageSearch): Go =>
    teamTarget(team, page, searchFor(page, { window, vs, ...picked }))
  return {
    team: (slug: string): Go => pickTarget(slug, undefined, { vs }),
    champion: (pick: string) => to('champions', { pick }),
    player: (player: string) => to('players', { player }),
    item: (item: string) => to('items', { item }),
    match: (match: string, game?: number) => to('match', { match, game }),
  }
}
