import type { Share } from '@/api/generated'
import { sampleText } from '@/lib/text/format'
import { isSmall, NONE, xOfN } from './shapes'
import { fewNote } from './tip'

export const greyClass = (s: Share) => (isSmall(s) ? 'text-muted-foreground' : '')

export const sampleLine = (s: Share, cases = s.total) => `${sampleText(s)}${fewNote(cases)}`

export const measureText = (value: number, unitWord: string, games: Share, digits = 1) =>
  games.total === 0
    ? NONE
    : `${value.toFixed(digits)}${unitWord && unitWord !== '%' ? ' ' : ''}${unitWord} (${xOfN(games)})`
