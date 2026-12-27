import type { ChampionEntry, Option } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { WhyText } from '@/components/shared/why-text'
import { Button } from '@/components/ui/button'
import { type PoolEffect, ROLES } from '@/lib/draft/series'
import { RoleSplit } from './role-split'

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

/** The chosen champion, why, and the one button that takes it. */
export function LockBar({ kind, chosen, option, effect, busy, onLock, onSkip }: LockBarProps) {
  const word = kind === 'ban' ? 'Ban' : 'Lock in'
  return (
    <div className="sticky bottom-2 z-1 flex min-h-[84px] flex-wrap items-center gap-3 rounded-lg bg-raised p-3 shadow-2">
      {chosen ? (
        <ChampionIcon name={chosen.name} size={56} className="rounded-md" />
      ) : (
        <span aria-hidden className="size-14 rounded-md border border-dashed border-line-strong" />
      )}
      <div aria-live="polite" className="min-w-0 flex-1 text-label text-muted-foreground">
        <p className="text-section font-semibold text-foreground">
          {chosen?.name ?? `Choose a champion to ${kind}`}
        </p>
        {option
          ? option.why.slice(0, 2).map((w, i) => (
              <p key={i}>
                <WhyText w={w} />
              </p>
            ))
          : chosen && (
              <p>
                {chosen.roles.map((r) => ROLES[r]).join(', ')}
                {chosen.roles.length > 0 && '. '}Not in our list for this step.
              </p>
            )}
        {option?.flex && <RoleSplit x={option} />}
      </div>
      <div className="flex items-center gap-2 max-sm:w-full">
        {kind === 'ban' && (
          <Button variant="ghost" size="touch" onClick={onSkip} disabled={busy}>
            No ban
          </Button>
        )}
        <Button
          size="touch"
          disabled={!chosen || busy}
          aria-label={chosen ? `${word} ${chosen.name}` : word}
          data-tip={kind === 'pick' && effect ? later(effect) : undefined}
          onClick={onLock}
          className="min-w-28 justify-center text-body font-semibold max-sm:flex-1"
        >
          {word}
        </Button>
      </div>
    </div>
  )
}
