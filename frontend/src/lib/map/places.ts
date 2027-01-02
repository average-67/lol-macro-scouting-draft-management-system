import { isSmall } from '@/lib/stats/shapes'
import { landmarkAt } from './rift'

type Spot = { id: number; u: number; v: number; count: number }
type Places = Map<string, Spot[]>
type Counted = { count: number; total: number }

export type RiftPlace = {
  name: string
  share: Counted
  league?: Counted
  top: Spot
}

export const lostAt = ({ count, total }: Counted) => 2 * count < total

const totalOf = (cells: Spot[]) => cells.reduce((sum, c) => sum + c.count, 0)

export function fightPlaces(
  kills: Spot[],
  deaths: Spot[],
  league: { kills: Spot[]; deaths: Spot[] },
  keep: (c: Spot) => boolean,
): RiftPlace[] {
  const [won, lost, leagueWon, leagueLost] = [kills, deaths, league.kills, league.deaths].map(
    (cells) => byName(cells.filter(keep)),
  ) as [Places, Places, Places, Places]
  const shareOf = (a: Spot[] = [], b: Spot[] = []) => ({
    count: totalOf(a),
    total: totalOf(a) + totalOf(b),
  })
  return [...new Set([...won.keys(), ...lost.keys()])]
    .map((name) => {
      const here = [...(won.get(name) ?? []), ...(lost.get(name) ?? [])]
      return {
        name,
        share: shareOf(won.get(name), lost.get(name)),
        league: shareOf(leagueWon.get(name), leagueLost.get(name)),
        top: here.reduce((a, b) => (b.count > a.count ? b : a)),
      }
    })
    .filter((p) => !isSmall(p.share))
    .toSorted((a, b) => b.share.total - a.share.total || a.name.localeCompare(b.name))
}

const byName = (cells: Spot[]) => {
  const places = new Map<string, Spot[]>()
  for (const c of cells) {
    const name = landmarkAt(c.u, c.v)
    places.set(name, [...(places.get(name) ?? []), c])
  }
  return places
}

export function riftPlaces(
  cells: Spot[],
  league: Spot[] = [],
  keep: (c: Spot) => boolean = () => true,
): RiftPlace[] {
  const total = totalOf(cells)
  const leagueTotal = totalOf(league)
  const theirs = byName(league.filter(keep))
  return [...byName(cells.filter((c) => c.count > 0 && keep(c)))]
    .map(([name, here]) => ({
      name,
      share: { count: totalOf(here), total },
      league: leagueTotal
        ? { count: totalOf(theirs.get(name) ?? []), total: leagueTotal }
        : undefined,
      top: here.reduce((a, b) => (b.count > a.count ? b : a)),
    }))
    .toSorted((a, b) => b.share.count - a.share.count || a.name.localeCompare(b.name))
}

export const spacedOut = (places: RiftPlace[], gap: number) =>
  places.reduce<RiftPlace[]>(
    (kept, p) =>
      kept.some((k) => Math.hypot(k.top.u - p.top.u, k.top.v - p.top.v) < gap)
        ? kept
        : [...kept, p],
    [],
  )
