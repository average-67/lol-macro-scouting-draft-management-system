import { useMemo } from 'react'
import { MapKind, type MapOut, useMaps } from '@/api/generated'
import { type Cell, cellsOf, heatPoints } from '@/components/map/map-explorer'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'
import { AGAINST, type Side } from './vision-data'

export const gamesOf = (m: MapOut, side: Side) => ({
  games: side === 'all' ? m.team_games : m.team_side_games[side],
  leagueGames: side === 'all' ? m.league_games : m.league_side_games[side],
})

export function useCells(m: MapOut, side: Side) {
  const { games, leagueGames } = gamesOf(m, side)
  const mine = useMemo(() => cellsOf(m.team, games, side), [m, games, side])
  const league = useMemo(() => cellsOf(m.league, leagueGames, side), [m, leagueGames, side])
  const max = Math.max(0.001, ...[...mine, ...league].map((c) => c.perGame))
  const points = useMemo(() => heatPoints(mine), [mine])
  return { mine, league, max, points }
}

export const aGame = (cells: Cell[], games: number) =>
  (cells.reduce((sum, c) => sum + c.count, 0) / Math.max(games, 1)).toFixed(1)

export function useFights(m: MapOut, kind: MapKind, side: Side) {
  const { view = 'density', phase, window } = usePageSearch()
  const team = useRouteTeam() ?? ''
  const against = AGAINST[kind]
  const asked = view === 'balance' && against !== undefined
  const q = useMaps(team, against ?? kind, { window, phase }, { query: { enabled: asked } })
  const other = ok(q.data)
  const fights = asked && other !== undefined
  const own = useCells(m, side)
  const met = useCells(other ?? m, side)
  const [won, lost] = kind === MapKind.deaths ? [met, own] : [own, met]
  const mode = view === 'balance' && !fights ? 'density' : view
  return { against, asked, fights, mode, won, lost, own } as const
}
