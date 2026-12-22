import type { HistoryOut } from '@/api/generated'
import { shortDate } from './history-text'

export type GameItem = { id: string; label: string; date?: string; divider?: boolean }

type Marker = { kind: string; date_key: string; value: string }

/** The line drawn at a change: "patch 26.3 from here" or "new: Faker". */
export const markerText = (m: Marker) =>
  m.kind === 'patch' ? `patch ${m.value} from here` : `new: ${m.value}`

/**
 * Puts a divider line between games at each change, so the games after the change sit on its newer side.
 * The order is read from the dates (newest first is the API's); a change outside the listed dates is left out.
 */
export function withMarkers(items: GameItem[], markers: Marker[]): GameItem[] {
  const dated = items.filter((g) => g.date)
  if (dated.length === 0 || markers.length === 0) return items
  const newestFirst = dated[0].date! >= dated[dated.length - 1].date!
  const lo = newestFirst ? dated[dated.length - 1].date! : dated[0].date!
  const hi = newestFirst ? dated[0].date! : dated[dated.length - 1].date!
  const at = new Map<number, GameItem[]>()
  for (const m of markers) {
    if (m.date_key < lo || m.date_key > hi) continue
    let i = -1
    items.forEach((g, k) => {
      if (!g.date || g.date < m.date_key) return
      if (newestFirst || i < 0) i = k
    })
    const slot = newestFirst ? i + 1 : i
    at.set(slot, [
      ...(at.get(slot) ?? []),
      { id: `marker:${m.kind}:${m.value}`, label: markerText(m), divider: true },
    ])
  }
  return items.flatMap((g, k) => [...(at.get(k) ?? []), g]).concat(at.get(items.length) ?? [])
}

/** One line per listed game of /history: "5 Mar 2026 vs lyon, game 2, won". */
export function gameItems(h: HistoryOut, name: (slug: string) => string = (s) => s): GameItem[] {
  return h.matches.flatMap((s) =>
    s.games.map((g) => ({
      id: `${s.key}:${g.game_number}`,
      date: g.date,
      label: `${shortDate(g.date)} vs ${name(s.opponent)}, game ${g.game_number}, ${g.won ? 'won' : 'lost'}`,
    })),
  )
}
