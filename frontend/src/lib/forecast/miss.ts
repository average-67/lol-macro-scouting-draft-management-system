import { MissReason, type ReplayStep } from '@/api/generated'
import { nth } from '@/lib/text/format'

/** Why the champion taken was not among our five names. */
export const MISS: Record<MissReason, string> = {
  close: '6th to 10th on our list',
  new_to_player: 'First time for the player',
  rare_ban: 'A ban nobody had made lately',
  unseen: 'Never picked or banned before',
  other: 'Further down our list',
}

export const missReasons = Object.values(MissReason)

type Stood = Pick<ReplayStep, 'hit' | 'place' | 'miss'>

/** "2nd on our list", or "First time for the player, 23rd on our list". */
export function stood({ hit, place, miss }: Stood) {
  if (hit === null) return 'No list for this step'
  const at = place ? `${nth(place)} on our list` : undefined
  if (hit) return at ?? 'On our list'
  if (!miss || miss === 'close' || miss === 'other') return at ?? 'Not on our list'
  return miss === 'unseen' || !at ? MISS[miss] : `${MISS[miss]}, ${at}`
}
