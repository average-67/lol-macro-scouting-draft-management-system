import type { AccuracyResult, AccuracyRow, Share } from '@/api/generated'
import { pct, xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'

export const RESULT_WORD: Record<AccuracyResult, string> = {
  holds_up: 'Holds up',
  record_only: 'History only',
  too_few_games: 'Too few games',
}

const UNIT = { games: 'games', tries: 'tries', pairs: "pairs of a player's events" }

/** What a rate test scored, "458 games"; empty when the row counts its own hits or has no sample. */
export const sampleText = (r: Partial<Pick<AccuracyRow, 'sample' | 'sample_unit'>>) =>
  r.sample && r.sample_unit ? `${r.sample.toLocaleString('en-US')} ${UNIT[r.sample_unit]}` : ''

/** "held 68 of 100 on unseen games, guessing: 53"; a rate test says what it scored; else empty. */
export function heldLine(
  row: Pick<AccuracyRow, 'ours' | 'guess'> & Partial<Pick<AccuracyRow, 'sample' | 'sample_unit'>>,
) {
  if (!row.ours) return sampleText(row) && `tested on ${sampleText(row)}`
  const held = `held ${row.ours.count} of ${row.ours.total} on unseen games`
  return row.guess ? `${held}, guessing: ${row.guess.count}` : held
}

/** A team share against the league's, in words; nothing for a small sample. */
export function versusLeague(team: Share, league: Share | null | undefined) {
  if (!league || isSmall(team) || isSmall(league)) return undefined
  const diff = Math.round(pct(team)) - Math.round(pct(league))
  if (diff === 0) return `as often as the league (${xOfN(league)})`
  return `${diff > 0 ? 'more' : 'less'} often than the league (${xOfN(league)})`
}
