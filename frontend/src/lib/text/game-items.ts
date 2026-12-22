import type { HistoryOut } from '@/api/generated'

/** One game behind a number; `label` is what a screen reader and the hover say. */
export type GameItem = {
  id: string
  date: string
  opponent: string
  won?: boolean | null
  label: string
  picks: string[]
}

export const gameItems = (h: HistoryOut): GameItem[] =>
  h.matches.flatMap((s) =>
    s.games.map((g) => ({
      id: `${s.key}:${g.game_number}`,
      date: s.date,
      opponent: s.opponent,
      won: g.won,
      label: `Game ${g.game_number}, ${g.won ? 'won' : 'lost'}${g.patch ? `, patch ${g.patch}` : ''}: ${g.picks.join(', ')}`,
      picks: g.picks,
    })),
  )
