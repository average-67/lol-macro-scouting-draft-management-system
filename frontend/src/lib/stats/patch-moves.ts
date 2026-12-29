import type { HistorySeries } from '@/api/generated'
import { isSmall, pct } from './shapes'

/** The champions whose share of their games moved most from one patch they played to the next; newest series first. */
export function patchMoves(matches: HistorySeries[], most = 6) {
  const games = matches.flatMap((m) => m.games)
  const [now, before] = [...new Set(games.flatMap((g) => g.patch ?? []))]
  if (!now || !before) return undefined
  const on = (patch: string, champion: string) => {
    const played = games.filter((g) => g.patch === patch)
    return {
      count: played.filter((g) => g.picks.includes(champion)).length,
      total: played.length,
    }
  }
  const names = games.filter((g) => g.patch === now || g.patch === before).flatMap((g) => g.picks)
  const all = [...new Set(names)].map((champion) => ({
    champion,
    a: on(now, champion),
    b: on(before, champion),
  }))
  const ranked = !!all[0] && !isSmall(all[0].a) && !isSmall(all[0].b)
  const champions = all
    .toSorted((x, y) =>
      ranked
        ? Math.abs(pct(y.a) - pct(y.b)) - Math.abs(pct(x.a) - pct(x.b))
        : y.a.count + y.b.count - (x.a.count + x.b.count),
    )
    .slice(0, most)
  return { now, before, champions, ranked }
}
