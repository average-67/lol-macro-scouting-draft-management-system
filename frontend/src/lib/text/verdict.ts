import type { AccuracyRow } from '@/api/generated'
import { countText, fraction, percentText } from '@/lib/stats/shapes'

const UNIT = {
  games: 'games',
  teams: 'teams',
  series: 'series',
  tries: 'tries',
  pairs: "pairs of a player's events",
}

/** What a rate test scored, "458 games"; empty when the row counts its own hits or has no sample. */
export const sampleText = (r: Partial<Pick<AccuracyRow, 'sample' | 'sample_unit'>>) =>
  r.sample && r.sample_unit ? `${countText(r.sample)} ${UNIT[r.sample_unit]}` : ''

/** "on later games right in 68% (68/100), a plain guess in 53%"; a rate test says what it scored; else empty. */
export function heldLine(
  row: Partial<Pick<AccuracyRow, 'ours' | 'guess' | 'sample' | 'sample_unit'>>,
) {
  if (!row.ours) return sampleText(row) && `tested on ${sampleText(row)}`
  const held = `on later games right in ${percentText(row.ours)} (${fraction(row.ours)})`
  return row.guess ? `${held}, a plain guess in ${percentText(row.guess)}` : held
}
