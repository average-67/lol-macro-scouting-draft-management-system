import type { HistoryStep } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { cn } from '@/lib/utils'

type SlotsProps = { steps: HistoryStep[]; kind: 'ban' | 'pick'; open: boolean }

function Slots({ steps, kind, open }: SlotsProps) {
  const size = kind === 'ban' ? 30 : 42
  const taken = steps.filter((s) => s.kind === kind)
  return (
    <span className="flex gap-1.5">
      {Array.from({ length: 5 }, (_, i) => {
        const champion = taken[i]?.champion
        const next = open && i === taken.length
        return champion ? (
          <ChampionIcon
            key={i}
            name={champion}
            size={size}
            banned={kind === 'ban'}
            className="rounded-md"
          />
        ) : (
          <span
            key={i}
            aria-hidden
            style={{ width: size, height: size }}
            className={cn(
              'grid place-items-center rounded-md border border-white/20 bg-black/30 font-label font-bold',
              next && 'border-2 border-brand text-brand',
            )}
          >
            {next && '?'}
          </span>
        )
      })}
    </span>
  )
}

type DraftSoFarProps = {
  steps: HistoryStep[]
  /** the kind of step the team is about to take, marked with a question mark */
  asks?: 'ban' | 'pick'
  teams: readonly [string, string]
}

/** Bans and picks of both teams so far. */
export function DraftSoFar({ steps, asks, teams }: DraftSoFarProps) {
  return (
    <div className="flex flex-wrap justify-between gap-x-8 gap-y-4">
      {(['team', 'opponent'] as const).map((who, i) => (
        <section key={who} aria-label={teams[i]} className="grid gap-2">
          <h4 className="text-label font-medium text-muted-foreground">{teams[i]}</h4>
          {(['ban', 'pick'] as const).map((k) => (
            <Slots
              key={k}
              kind={k}
              steps={steps.filter((s) => s.who === who)}
              open={who === 'team' && k === asks}
            />
          ))}
        </section>
      ))}
    </div>
  )
}
