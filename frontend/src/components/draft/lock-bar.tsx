import type { ChampionEntry, Option } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { WhyText, whyTip } from '@/components/shared/why-text'
import { Button } from '@/components/ui/button'
import { tipOn } from '@/lib/app/tips'
import { type PoolEffect, ROLES } from '@/lib/draft/series'
import type { TipCard } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

type LockBarProps = {
  kind: 'ban' | 'pick'
  chosen?: ChampionEntry
  /** its place in our list for this step */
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

/** The name of the chosen champion, the first reason for it, and the one button that takes it. */
export function LockBar({ kind, chosen, option, effect, busy, onLock, onSkip }: LockBarProps) {
  const word = kind === 'ban' ? 'Ban' : 'Lock in'
  return (
    <div className="grid justify-items-center gap-1 text-center">
      <p
        aria-live="polite"
        className={cn(
          'text-2xl leading-8 font-bold',
          !chosen && 'text-section font-medium text-muted-foreground',
        )}
      >
        {chosen?.name ?? `Choose a champion to ${kind}`}
      </p>
      <p
        className="min-h-[18px] max-w-full truncate text-caption text-muted-foreground"
        {...tipOn<HTMLParagraphElement>(
          option && {
            ...whyTip(option),
            picture: <ChampionIcon name={option.champion} size={36} bare />,
          },
        )}
      >
        {option?.why[0] ? (
          <WhyText w={option.why[0]} />
        ) : (
          chosen && [...chosen.roles.map((r) => `${ROLES[r]}. `), 'Not in our list for this step']
        )}
      </p>
      <div className="mt-1 flex w-full gap-2 sm:w-64">
        <Button
          size="touch"
          disabled={!chosen || busy}
          aria-label={chosen ? `${word} ${chosen.name}` : word}
          {...tipOn<HTMLButtonElement>(kind === 'pick' && effect ? later(effect) : undefined)}
          onClick={onLock}
          className="h-12 flex-1 justify-center text-lg font-bold"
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
      </div>
    </div>
  )
}
