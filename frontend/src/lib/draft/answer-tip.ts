import type { LaneCounter } from '@/api/generated'
import type { TipCard } from '@/lib/stats/tip'
import { shareRow } from '@/lib/stats/tip-cards'
import { signedText, unitCount } from '@/lib/text/units'

export const answerTip = (l: LaneCounter, champion: string): TipCard => ({
  title: `${l.champion} into ${champion}`,
  sub: `Gold at 15:00 from ${unitCount(l.lane_games)} of ${l.champion} in the role`,
  value: signedText(l.edge_gold),
  rows: [
    l.met.total > 0 ? shareRow(`${champion} behind when they met`, l.met) : { name: 'Never met' },
  ],
})
