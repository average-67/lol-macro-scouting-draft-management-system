import type { ChampionEntry, Option } from '@/api/generated'
import { moreWhy, WhyText } from '@/components/shared/cards/why-text'
import { Button } from '@/components/ui/button'
import { tipOn } from '@/lib/app/tips/tips'
import { type PoolEffect, ROLES } from '@/lib/draft/series'
import type { TipCard } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
import { ACTION, ActionBar } from './action-bar'

type LockBarProps = {
  kind: 'ban' | 'pick'
  chosen?: ChampionEntry
  option?: Option
  effect: PoolEffect
  busy: boolean
  onLock: () => void
  onSkip: () => void
}

const later = (e: NonNullable<PoolEffect>): TipCard => ({
  title: 'Locked for both teams after this game',
  rows: [
    {
      name: `Champions open in ${unitCount(e.later, 'later games')}`,
      value: `${e.after}/${e.open}`,
    },
  ],
})

export function LockBar({ kind, chosen, option, effect, busy, onLock, onSkip }: LockBarProps) {
  const word = kind === 'ban' ? 'Ban' : 'Lock in'
  return (
    <ActionBar
      title={chosen?.name ?? `Choose a champion to ${kind}`}
      strong={!!chosen}
      tip={option && moreWhy(option, option.why.slice(0, 1))}
      note={
        option?.why[0] ? (
          <WhyText w={option.why[0]} />
        ) : (
          chosen && [...chosen.roles.map((r) => `${ROLES[r]}. `), 'Not in our list for this step']
        )
      }
    >
      <Button
        size="touch"
        disabled={!chosen || busy}
        aria-label={chosen ? `${word} ${chosen.name}` : word}
        {...tipOn(kind === 'pick' && effect ? later(effect) : undefined)}
        onClick={onLock}
        className={ACTION}
      >
        {word}
      </Button>
      {kind === 'ban' && (
        <Button
          variant="outline"
          size="touch"
          onClick={onSkip}
          disabled={busy}
          className="h-12 text-muted-foreground"
        >
          No ban
        </Button>
      )}
    </ActionBar>
  )
}
