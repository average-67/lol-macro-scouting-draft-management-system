import type { Share } from '@/api/generated'

/** Below this many games a number is greyed (and shown without a verdict). */
export const SMALL_SAMPLE = 8

export const isSmall = (s: Share) => s.total < SMALL_SAMPLE

export const xOfN = (s: Share, unit = 'games') =>
  `${s.count} of ${s.total} ${unit === 'games' && s.total === 1 ? 'game' : unit}`

/** Percent of a share, 0 when the total is 0. */
export const pct = (s: Share) => (s.total > 0 ? (100 * s.count) / s.total : 0)

export const greyClass = (s: Share) => (isSmall(s) ? 'opacity-50' : '')

export const NONE = 'none in this window'

/** "60% (12 of 20 games)"; a total of 0 is "none in this window", never "0%". */
export const shareText = (s: Share, unit = 'games') =>
  s.total === 0 ? NONE : `${Math.round(pct(s))}% (${xOfN(s, unit)})`

/** A measure in its own unit over the games it counts: "1.9 per minute (18 of 20 games)". */
export const measureText = (value: number, unitWord: string, games: Share, digits = 1) =>
  games.total === 0
    ? NONE
    : `${value.toFixed(digits)}${unitWord ? ` ${unitWord}` : ''} (${xOfN(games)})`

export const percent = (s: Share) => Math.round(pct(s))

/** Enough games for a verdict: a share that is not small and not empty. */
export const enough = (s: Share | null | undefined): s is Share => !!s && s.total > 0 && !isSmall(s)
