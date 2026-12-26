import type { Share } from '@/api/generated'
import { isSmall, pct, xOfN } from './shapes'

export const greyClass = (s: Share) => (isSmall(s) ? 'text-muted-foreground' : '')

export const NONE = 'none in this window'

export const shareText = (s: Share, unit = 'games') =>
  s.total === 0 ? NONE : isSmall(s) ? xOfN(s, unit) : `${xOfN(s, unit)} (${Math.round(pct(s))}%)`

export const measureText = (value: number, unitWord: string, games: Share, digits = 1) =>
  games.total === 0
    ? NONE
    : `${value.toFixed(digits)}${unitWord && unitWord !== '%' ? ' ' : ''}${unitWord} (${xOfN(games)})`
