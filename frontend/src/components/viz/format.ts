export type Share = { count: number; total: number }

/** Below this many games a number is greyed (and shown without a verdict). */
export const SMALL_SAMPLE = 8

export const isSmall = (s: Share) => s.total < SMALL_SAMPLE

export const xOfN = (s: Share, unit = 'games') => `${s.count} of ${s.total} ${unit}`

/** Percent of a share, 0 when the total is 0. */
export const pct = (s: Share) => (s.total > 0 ? (100 * s.count) / s.total : 0)

export const greyClass = (s: Share) => (isSmall(s) ? 'opacity-50' : '')
