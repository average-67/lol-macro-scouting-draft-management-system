import type { Game } from '@/lib/draft/series'
import { KIND, sideOf, teamAt } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { ChampionIcon } from '../shared/champion-icon'
import { LINE, TINT } from './sides'

const PHASES = [
  { label: 'Ban 1', from: 1, to: 6 },
  { label: 'Pick 1', from: 7, to: 12 },
  { label: 'Ban 2', from: 13, to: 16 },
  { label: 'Pick 2', from: 17, to: 20 },
]

export function PhaseTimeline({
  game,
  next,
  onJump,
}: {
  game: Game
  next: number
  onJump?: (seq: number) => void
}) {
  return (
    <ol
      className="flex flex-wrap items-end gap-x-2 gap-y-2"
      aria-label="The 20 steps of the draft in order"
    >
      {PHASES.map((p) => (
        <li key={p.label}>
          <div className="mb-1 text-caption text-faint">{p.label}</div>
          <ol className="flex gap-px">
            {Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i).map((seq) => {
              const a = game.actions[seq - 1]
              const side = sideOf(game, teamAt(game, seq))
              const isBan = KIND(seq) === 'ban'
              return (
                <li key={seq}>
                  <button
                    type="button"
                    disabled={!a || !onJump}
                    onClick={() => onJump?.(seq)}
                    data-tip={`Step ${seq}: ${isBan ? 'ban' : 'pick'}${a ? `, ${a.champion ?? 'missed ban'}` : ''}`}
                    className={cn(
                      'relative grid size-5 place-items-center overflow-hidden rounded-[3px] border-b-2 font-mono text-caption leading-none',
                      LINE[side],
                      a ? 'bg-secondary' : cn(TINT[side], 'text-faint'),
                      seq === next &&
                        'ring-2 ring-brand ring-offset-1 ring-offset-card text-foreground',
                    )}
                  >
                    {a?.champion ? (
                      <ChampionIcon
                        name={a.champion}
                        size={20}
                        banned={isBan}
                        className="rounded-none"
                      />
                    ) : a ? (
                      '–'
                    ) : (
                      seq
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </li>
      ))}
    </ol>
  )
}
