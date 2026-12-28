import type { MapOut, MapPhase } from '@/api/generated'
import { Block, Seg } from '@/components/shared/layout'
import { tip } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import { PHASES } from './vision-data'

export function When({
  m,
  phase,
  onPhase,
}: {
  m: MapOut
  phase?: MapPhase
  onPhase: (p?: MapPhase) => void
}) {
  const drawn = PHASES.filter((x) => m.phases?.some((p) => p.phase === x.value && p.cells_kept > 0))
  if (drawn.length === 0) return null
  return (
    <div className="mt-4">
      <Seg
        label="When"
        value={phase ?? 'all'}
        options={[
          ['all', 'Whole game'],
          ...drawn.map((x) => [x.value, `${x.label}, ${x.span}`] as const),
        ]}
        onChange={(p) => onPhase(p === 'all' ? undefined : p)}
      />
    </div>
  )
}

export function Minutes({ m, noun, phase }: { m: MapOut; noun: string; phase?: MapPhase }) {
  const minutes = m.minutes ?? []
  if (minutes.length === 0) return null
  const mean = (n: number) => (n / Math.max(m.team_games, 1)).toFixed(2)
  const top = Math.max(1, ...minutes.map((x) => x.spots))
  const peak = minutes.find((x) => x.spots === top)!
  const last = minutes[minutes.length - 1].minute
  const p = m.phases?.find((x) => x.phase === phase)
  const lit = (minute: number) =>
    !p || (minute * 60 >= p.from_s && (p.to_s == null || minute * 60 < p.to_s))
  return (
    <Block
      mark="ward"
      title={`When do their ${noun} come?`}
      lead="One bar per minute of the game. Point at one for its average."
      sub={`${noun[0].toUpperCase()}${noun.slice(1)} in each minute, as an average a game on both sides.`}
      aside={
        <span className="xn ml-auto">
          Most at minute {peak.minute}: {mean(peak.spots)} a game
        </span>
      }
    >
      <div
        role="img"
        aria-label={`${noun} per minute from minute ${minutes[0].minute} to ${last}; most at minute ${peak.minute}, ${mean(peak.spots)} a game.`}
        className="flex h-[calc(100%-1.5rem)] min-h-28 items-end gap-px"
      >
        {minutes.map((x) => (
          <span
            key={x.minute}
            data-tip={tip(
              `Minute ${x.minute}: ${mean(x.spots)} ${noun} a game`,
              unitCount(m.team_games),
            )}
            className="group flex h-full min-w-0 flex-1 items-end"
          >
            <span
              className={cn(
                'w-full rounded-t-[2px] group-hover:bg-foreground',
                lit(x.minute) ? 'bg-bar' : 'bg-track',
              )}
              style={{ height: `${Math.max(4, (100 * x.spots) / top)}%` }}
            />
          </span>
        ))}
      </div>
      <ul className="sr-only">
        {minutes.map((x) => (
          <li key={x.minute}>
            Minute {x.minute}: {mean(x.spots)} {noun} a game
          </li>
        ))}
      </ul>
      <div className="mt-1 flex justify-between text-caption text-faint">
        <span>{minutes[0].minute} min</span>
        <span>{last} min</span>
      </div>
    </Block>
  )
}
