import { landmarkAt } from './rift'

type Spot = { id: number; u: number; v: number; count: number }
type Counted = { count: number; total: number }

export type RiftPlace = {
  name: string
  share: Counted
  league?: Counted
  top: Spot
}

const totalOf = (cells: Spot[]) => cells.reduce((sum, c) => sum + c.count, 0)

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
