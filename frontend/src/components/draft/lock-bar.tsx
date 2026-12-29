import type { ChampionEntry, Option } from '@/api/generated'
import { WhyText, whyTip } from '@/components/shared/why-text'
import { Button } from '@/components/ui/button'
import { type PoolEffect, ROLES } from '@/lib/draft/series'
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

const later = (e: NonNullable<PoolEffect>) =>
  `Locked for both teams after this game: ${e.later} later ${e.later === 1 ? 'game starts' : 'games start'} with ${e.after} of ${e.open} champions open`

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
        data-tip={option ? whyTip(option) : undefined}
      >
        {option?.why[0] ? (
          <WhyText w={option.why[0]} />
        ) : (
          chosen && [...chosen.roles.map((r) => `${ROLES[r]}. `), 'Not in our list for this step']
        )}
      </p>
      <div className="relative mt-1 max-sm:w-full">
        <Button
          size="touch"
          disabled={!chosen || busy}
          aria-label={chosen ? `${word} ${chosen.name}` : word}
          data-tip={kind === 'pick' && effect ? later(effect) : undefined}
          onClick={onLock}
          className="h-12 w-full justify-center text-lg font-bold sm:w-64"
        >
          {word}
        </Button>
        {kind === 'ban' && (
          <Button
            variant="outline"
            size="touch"
            onClick={onSkip}
            disabled={busy}
            className="text-muted-foreground sm:absolute sm:top-0.5 sm:left-full sm:ml-2 sm:whitespace-nowrap"
          >
            No ban
          </Button>
        )}
      </div>
    </div>
  )
}
