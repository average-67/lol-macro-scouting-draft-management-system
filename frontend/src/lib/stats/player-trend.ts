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

export function championTrend(matches: HistorySeries[], champion: string) {
  const games = matches
    .toReversed()
    .flatMap((m) => m.games.map((g) => ({ ...g, event: m.event, seat: g.picks.indexOf(champion) })))
  const played = games.filter((g) => g.seat >= 0)
  return {
    picked: byEvent(games.map((g) => ({ event: g.event, hit: g.seat >= 0 }))),
    won: byEvent(played.map((g) => ({ event: g.event, hit: g.won }))),
    banned: byEvent(games.map((g) => ({ event: g.event, hit: g.their_bans.includes(champion) }))),
  }
}
