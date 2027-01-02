import type { HistorySeries } from '@/api/generated'
import { byEvent } from './trend'

export function playerTrend(matches: HistorySeries[], player: string, champion: string) {
  const games = matches.toReversed().flatMap((m) =>
    m.games.flatMap((g) => {
      const seat = g.players.indexOf(player)
      return seat < 0 ? [] : [{ event: m.event, hit: g.picks[seat] === champion, won: g.won }]
    }),
  )
  return {
    picked: byEvent(games),
    won: byEvent(games.filter((g) => g.hit).map(({ event, won }) => ({ event, hit: won }))),
  }
}
