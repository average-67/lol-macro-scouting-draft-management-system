import type { AccuracyResult, AccuracyRow, Share } from '@/api/generated'
import { isSmall, pct, xOfN } from '@/lib/stats/count'

export const RESULT_WORD: Record<AccuracyResult, string> = {
  holds_up: 'Holds up',
  record_only: 'History only',
  too_few_games: 'Too few games',
}

/** "held 68 of 100 on unseen games, guessing: 53"; empty when the row has no count. */
export function heldLine(row: Pick<AccuracyRow, 'ours' | 'guess'>) {
  if (!row.ours) return ''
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
