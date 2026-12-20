import { DDRAGON } from '@/components/shared/champion-icon'

export type Share = { count: number; total: number }

/** Below this many games a number is greyed (and shown without a verdict). */
export const SMALL_SAMPLE = 8

export const isSmall = (s: Share) => s.total < SMALL_SAMPLE

export const xOfN = (s: Share, unit = 'games') => `${s.count} of ${s.total} ${unit}`

/** Percent of a share, 0 when the total is 0. */
export const pct = (s: Share) => (s.total > 0 ? (100 * s.count) / s.total : 0)

export const greyClass = (s: Share) => (isSmall(s) ? 'opacity-50' : '')

/** 125 -> "2:05" */
export function clock(seconds: number) {
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Data Dragon champion id ("MissFortune") to its square image, data size. */
export const championImage = (icon: string) => `${DDRAGON}/${icon}.png`
