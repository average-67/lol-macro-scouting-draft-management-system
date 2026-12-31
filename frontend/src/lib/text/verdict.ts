import type { AccuracyRow } from '@/api/generated'
import { countText, fraction, percentText } from '@/lib/stats/shapes'

const UNIT = {
  games: 'games',
  teams: 'teams',
  series: 'series',
  tries: 'tries',
  pairs: "pairs of a player's events",
}

export const sampleText = (r: Partial<Pick<AccuracyRow, 'sample' | 'sample_unit'>>) =>
  r.sample && r.sample_unit ? `${countText(r.sample)} ${UNIT[r.sample_unit]}` : ''

export function heldLine(
  row: Partial<Pick<AccuracyRow, 'ours' | 'guess' | 'sample' | 'sample_unit'>>,
) {
  if (!row.ours) return sampleText(row) && `tested on ${sampleText(row)}`
  const held = `on later games right in ${percentText(row.ours)} (${fraction(row.ours)})`
  return row.guess ? `${held}, a plain guess in ${percentText(row.guess)}` : held
}
