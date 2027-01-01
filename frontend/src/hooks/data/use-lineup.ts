import { usePlayers } from '@/api/generated'
import { ALL_GAMES } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { useLinks } from '@/hooks/address/use-links'
import { usePageSearch, useRouteTeam } from './use-teams'

export function useLineup(of?: string) {
  const here = useRouteTeam() ?? ''
  const whose = of ?? here
  const { window = ALL_GAMES } = usePageSearch()
  const links = useLinks(of)
  const lineup =
    ok(usePlayers(whose, { window }, { query: { enabled: !!whose } }).data)?.players ?? []
  return {
    lineup,
    player: (name: string) =>
      lineup.some((p) => p.name === name) ? links.player(name) : undefined,
  }
}
