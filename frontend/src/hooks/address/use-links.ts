import type { MapKind } from '@/api/generated'
import type { Go } from '@/lib/nav/go'
import { type PageName, teamTarget } from '@/lib/nav/nav'
import { type PageSearch, searchFor } from '@/lib/nav/page-search'
import { useCarriedSearch } from './use-carried-search'
import { usePageSearch, useRouteTeam, useTab } from '@/hooks/data/use-teams'

const given = (picked: PageSearch) =>
  Object.fromEntries(Object.entries(picked).filter(([, v]) => v !== undefined))

export function useLinks(of?: string) {
  const here = useRouteTeam() ?? ''
  const team = of ?? here
  const search = usePageSearch()
  const tab = useTab()
  const { window } = search
  const { vs } = useCarriedSearch(team, true)
  const to = (page: PageName, picked: PageSearch): Go =>
    teamTarget(
      team,
      page,
      searchFor(page, {
        ...(page === tab && team === here ? search : { window, vs }),
        ...given(picked),
      }),
    )
  return {
    team: (slug: string): Go =>
      teamTarget(slug, undefined, { window, vs: vs === slug ? undefined : vs }),
    champion: (pick: string) => to('champions', { pick }),
    player: (player: string) => to('players', { player }),
    map: (kind: MapKind) => to('maps', { kind }),
    jungle: () => to('jungle', {}),
    item: (item: string) => to('items', { item }),
    match: (match: string, game?: number) => to('match', { match, game }),
  }
}
