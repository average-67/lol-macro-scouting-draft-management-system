import { DDRAGON } from '@/components/shared/champion-icon'

export type Share = { count: number; total: number }

/** Fewer games than this: the mark is greyed, nothing else changes. */
export const SMALL_SAMPLE = 8

export const isSmall = (total: number) => total < SMALL_SAMPLE

/** "12 of 20 games" */
export const xOfN = ({ count, total }: Share, unit = 'games') => `${count} of ${total} ${unit}`

/** 125 -> "2:05" */
export function clock(seconds: number) {
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Data Dragon champion id ("MissFortune") to its square image, data size. */
export const championImage = (icon: string) => `${DDRAGON}/${icon}.png`
