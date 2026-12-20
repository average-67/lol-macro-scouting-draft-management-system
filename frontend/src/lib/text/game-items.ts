import type { EarlyGoal, HistoryOut } from '@/api/generated'
import { xOfN } from '@/lib/stats/count'

export type GameItem = { id: string; label: string }

/** "herald first in 3 of 9 games before, taken here": the team's record before the game and this game. */
export const earlyText = (e: EarlyGoal) =>
  e.before.total === 0
    ? `${e.first} no games before, ${e.happened ? 'taken here' : 'not here'}`
    : `${e.first} first in ${xOfN(e.before)} before, ${e.happened ? 'taken here' : 'not here'}`

/** One line per listed game of /history: "2026-03-05 vs lyon, game 2, won". */
export function gameItems(h: HistoryOut, name: (slug: string) => string = (s) => s): GameItem[] {
  return h.matches.flatMap((s) =>
    s.games.map((g) => ({
      id: `${s.key}:${g.number}`,
      label: `${g.date} vs ${name(s.opponent)}, game ${g.number}, ${g.won ? 'won' : 'lost'}${g.early.length ? `; early plan: ${g.early.map(earlyText).join('; ')}` : ''}`,
    })),
  )
}
