import type { Game } from '@/lib/draft/series'
import { KIND, sideOf, teamAt } from '@/lib/draft/series'
import { tipOn } from '@/lib/app/tips'
import { capitalise } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { FILL } from './sides'

const PHASES = [
  { label: 'First bans', from: 1, to: 6 },
  { label: 'First picks', from: 7, to: 12 },
  { label: 'Second bans', from: 13, to: 16 },
  { label: 'Second picks', from: 17, to: 20 },
]

const turn = (game: Game, seq: number) =>
  `${sideOf(game, teamAt(game, seq))} ${KIND(seq) === 'ban' ? 'bans' : 'picks'}`

type PhaseTimelineProps = { game: Game; next: number }

/** The 20 steps as one line in the colours of the sides: whose turn it is, and whose comes after. */
export function PhaseTimeline({ game, next }: PhaseTimelineProps) {
  const ahead = [next, next + 1, next + 2].filter((seq) => seq <= 20)
  return (
    <div
      role="img"
      aria-label={`Step ${next} of 20: ${ahead.map((seq) => turn(game, seq)).join(', then ')}`}
      className="flex w-full gap-2"
    >
      {PHASES.map((p) => (
        <span key={p.label} className="flex gap-0.5" style={{ flex: p.to - p.from + 1 }}>
          {Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i).map((seq) => (
            <span
              key={seq}
              {...tipOn<HTMLSpanElement>({
                title: p.label,
                sub: `Step ${seq} of 20`,
                rows: [
                  {
                    name: capitalise(turn(game, seq)),
                    look: FILL[sideOf(game, teamAt(game, seq))],
                  },
                ],
              })}
              className="flex h-3 flex-1 items-center"
            >
              <span
                className={cn(
                  'w-full rounded-[2px] transition-[height,opacity] duration-300',
                  FILL[sideOf(game, teamAt(game, seq))],
                  seq === next ? 'h-3' : 'h-1',
                  seq > next && 'opacity-35',
                )}
              />
            </span>
          ))}
        </span>
      ))}
    </div>
  )
}
