import type { HistoryOut } from '@/api/generated'

export type GameItem = { id: string; label: string }

/** One line per listed game of /history: "2026-03-05 vs lyon, game 2, won". */
export function gameItems(h: HistoryOut, name: (slug: string) => string = (s) => s): GameItem[] {
  return h.matches.flatMap((s) =>
    s.games.map((g) => ({
      id: `${s.key}:${g.number}`,
      label: `${g.date} vs ${name(s.opponent)}, game ${g.number}, ${g.won ? 'won' : 'lost'}`,
    })),
  )
}
