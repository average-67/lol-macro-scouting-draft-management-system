import { AccuracyResult, type AccuracyRow } from '@/api/generated'
import { xOfN } from '@/lib/stats/count'

export type Counted = AccuracyRow & {
  ours: NonNullable<AccuracyRow['ours']>
  guess: NonNullable<AccuracyRow['guess']>
}

/** A rate test has no hit count: ours or guess is null. */
export const counted = (r: AccuracyRow): r is Counted => !!r.ours && !!r.guess

/** How many calls hold up, are record only, or have too few games. */
export function tally(rows: AccuracyRow[]) {
  const n = (result: AccuracyResult) => rows.filter((r) => r.result === result).length
  return {
    held: n(AccuracyResult.holds_up),
    record: n(AccuracyResult.record_only),
    tooFew: n(AccuracyResult.too_few_games),
    total: rows.length,
  }
}

/** Kinds that are about the map: the one image we have for them. */
export const MAP_KINDS: ReadonlySet<string> = new Set(['maps_wards', 'kill_maps', 'death_maps'])

/** Why a record-only row is not a forecast, in plain words with its numbers. */
export const recordReason = (r: AccuracyRow) =>
  counted(r)
    ? `Ours ${xOfN(r.ours, 'tries')}, plain guess ${xOfN(r.guess, 'tries')}: no better`
    : 'Rate test: no hit count'
