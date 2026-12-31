import type { WonShare, WonWhen as When } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { Stat, Stats } from '@/components/shared/cards/stat'

const LABEL: Record<When, string> = {
  ahead_15: 'Ahead at 15:00',
  behind_15: 'Behind at 15:00',
  under_25: 'Under 25 minutes',
  from_25_to_35: '25 to 35 minutes',
  over_35: 'Over 35 minutes',
}

type WonWhenProps = { list: WonShare[] }

export const WonWhenBlock = ({ list }: WonWhenProps) => (
  <Block
    mark="crown"
    title="When do they win?"
    lead="Games won after a lead or a deficit, and by the length of the game."
    sub="A record of past games, not a forecast. The lead is in team gold; a level game counts in neither."
  >
    <Stats label="Games won">
      {list.map(({ when, won }) => (
        <Stat key={when} label={LABEL[when]} share={won} hint="Games won" />
      ))}
    </Stats>
  </Block>
)
