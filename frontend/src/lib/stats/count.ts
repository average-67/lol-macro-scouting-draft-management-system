import type { Share } from '@/api/generated'
import { isSmall, NONE, xOfN } from './shapes'

export const greyClass = (s: Share) => (isSmall(s) ? 'text-muted-foreground' : '')

export const measureText = (value: number, unitWord: string, games: Share, digits = 1) =>
  games.total === 0
    ? NONE
    : `${value.toFixed(digits)}${unitWord && unitWord !== '%' ? ' ' : ''}${unitWord} (${xOfN(games)})`
