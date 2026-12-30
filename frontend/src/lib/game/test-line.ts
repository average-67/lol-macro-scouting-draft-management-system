import type { AccuracyKind } from '@/api/generated'
import { heldLine } from '@/lib/text/verdict'
import { capitalise } from '@/lib/text/format'

const COUNTED: Partial<Record<string, string>> = {
  ban_in_list: 'bans',
  pick_in_list: 'picks',
  pick_first: 'picks',
  pick_reply: 'picks',
  ban_shield: 'picks',
  next_game_in_list: 'picks',
  instead_in_list: 'picks',
  win_gate: 'games',
  win_estimate: 'games',
} satisfies Partial<Record<AccuracyKind, string>>

export const testUnit = ({ kind }: { kind: string }, _unit?: string) => COUNTED[kind]

export const testLine = (row: Parameters<typeof heldLine>[0], _unit?: string) =>
  capitalise(heldLine(row))
