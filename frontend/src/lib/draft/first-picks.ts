import type { HistorySeries } from '@/api/generated'

const MIN_GAMES = 20

type FirstPick = { player: string; before: number }

/** A series' picks by a player with 20+ earlier games for the team and none on that champion, by `game|champion`. `matches` is /history, newest first. */
export function firstPicks(matches: HistorySeries[], key: string) {
  const found = new Map<string, FirstPick>()
  const at = matches.findIndex((m) => m.key === key)
  if (at < 0) return found
  const older = matches.slice(at + 1).flatMap((m) => m.games)
  const { games } = matches[at]
  for (const g of games) {
    const before = [...older, ...games.filter((x) => x.game_number < g.game_number)]
    g.picks.forEach((champion, seat) => {
      const player = g.players[seat]
      if (!player) return
      const theirs = before.filter((x) => x.players.includes(player)).length
      // an earlier pick by an unnamed player may have been theirs
      const known = before.some((x) =>
        x.picks.some((c, i) => c === champion && [player, ''].includes(x.players[i])),
      )
      if (theirs >= MIN_GAMES && !known)
        found.set(`${g.game_number}|${champion}`, { player, before: theirs })
    })
  }
  return found
}
