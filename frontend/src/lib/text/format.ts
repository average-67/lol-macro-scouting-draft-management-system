import type { Share } from '@/api/generated'
import { xOfN } from '@/lib/stats/shapes'
import { unitCount } from './units'

export const sampleText = (s: Share) => (s.count === s.total ? unitCount(s.total) : xOfN(s))

/** Game clock in seconds as m:ss; a dash when the API has none. */
export const clock = (seconds: number | null | undefined) => {
  if (seconds == null) return '—'
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** "0:13 earlier" or "0:05 later" than the league, from the clocks as shown; nothing when one is missing. */
export const clockGap = (seconds: number | null | undefined, league: number | null | undefined) => {
  if (seconds == null || league == null) return undefined
  const gap = Math.round(seconds) - Math.round(league)
  if (gap === 0) return 'same as the league'
  return `${clock(Math.abs(gap))} ${gap < 0 ? 'earlier' : 'later'}`
}

export const clockLine = (
  seconds: number | null | undefined,
  league: number | null | undefined,
) => {
  const gap = clockGap(seconds, league)
  if (!gap) return undefined
  const line = gap.startsWith('same') ? capitalise(gap) : `${gap} than the league`
  return `${line} (${clock(league)})`
}

export const capitalise = (a: string) => a.replace(/^./, (c) => c.toUpperCase())
