import { create } from 'zustand'
import type { BoardIn } from '@/api/generated'
import type { BestOf, Game, Roles } from '@/lib/draft/series'

type Kept = { body: BoardIn; games: Game[]; bestOf: BestOf; roles: Roles }
type Feed = { kept?: Kept; set: (kept: Kept) => void }

/** The series the coach set up on the draft board, kept for the board and the match report in this visit; nothing is stored. */
export const useSeriesFeed = create<Feed>((set) => ({ set: (kept) => set({ kept }) }))

export const keptSeries = (us: string, them: string) => {
  const kept = useSeriesFeed.getState().kept
  return kept?.body.teams[0] === us && kept.body.teams[1] === them ? kept : undefined
}
