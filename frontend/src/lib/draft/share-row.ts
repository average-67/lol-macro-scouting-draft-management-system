import { isSmall, percentText, type Share, xOfN } from '@/lib/stats/shapes'
import type { TipRow } from '@/lib/stats/tip'

export const shareRow = (name: string, share: Share, unit = 'games'): TipRow =>
  share.total
    ? {
        name,
        value: percentText(share),
        note: xOfN(share, unit),
        few: isSmall(share),
      }
    : { name, note: xOfN(share, unit) }
