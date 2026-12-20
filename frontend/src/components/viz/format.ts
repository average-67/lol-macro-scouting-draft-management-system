import { DDRAGON } from '@/components/shared/champion-icon'

export { greyClass, isSmall, pct, SMALL_SAMPLE, xOfN } from '@/lib/stats/count'
export type { Share } from '@/api/generated'

/** 125 -> "2:05" */
export function clock(seconds: number) {
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Data Dragon champion id ("MissFortune") to its square image, data size. */
export const championImage = (icon: string) => `${DDRAGON}/${icon}.png`
