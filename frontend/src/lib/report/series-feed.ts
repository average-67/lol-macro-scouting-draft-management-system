import { create } from 'zustand'
import type { BoardIn } from '@/api/generated'

/** The series the coach set up on the draft board, kept for the match report in this visit; nothing is stored. */
export const useSeriesFeed = create<{ body?: BoardIn; set: (b: BoardIn) => void }>((set) => ({
  set: (body) => set({ body }),
}))
