import type { MapOut, MapPhase } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { cn } from '@/lib/utils'
import { PHASES } from './vision-data'

/** When in the game: the whole game or one phase, each with its share of the team's spots; a phase with no cell is greyed with the reason under the control. */
export function When({
  m,
  noun,
  phase,
  onPhase,
}: {
  m: MapOut
  noun: string
  phase?: MapPhase
  onPhase: (p?: MapPhase) => void
}) {
  const phases = m.phases ?? []
  if (phases.length === 0) return null
  const total = phases.reduce((a, p) => a + p.spots, 0)
  const off = phases.filter((p) => p.cells_kept === 0)
  const btn = (on: boolean, disabled?: boolean) =>
    cn(
      'flex min-h-6 flex-col items-start rounded-md border px-2.5 py-1 text-left text-label focus-visible:outline-2 focus-visible:outline-ring',
      on
        ? 'border-brand bg-accent-tint text-foreground'
        : 'border-border text-muted-foreground hover:border-input hover:text-foreground',
      disabled && 'cursor-not-allowed opacity-45 hover:border-border hover:text-muted-foreground',
    )
  return (
    <div
      role="group"
      aria-label="When in the game"
      className="mt-4 flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 text-label text-muted-foreground">When</span>
      <button
        type="button"
        aria-pressed={!phase}
        onClick={() => onPhase(undefined)}
        className={btn(!phase)}
      >
        <span className="font-medium">Whole game</span>
        <span className="xn">
          {total}/{total} {noun}
        </span>
      </button>
      {PHASES.map((x) => {
        const p = phases.find((y) => y.phase === x.value)
        const disabled = !p || p.cells_kept === 0
        return (
          <button
            key={x.value}
            type="button"
            aria-pressed={phase === x.value}
            aria-disabled={disabled}
            aria-describedby={disabled ? 'when-why' : undefined}
            onClick={() => !disabled && onPhase(x.value)}
            className={btn(phase === x.value, disabled)}
          >
            <span className="font-medium">
              {x.label}, {x.span}
            </span>
            <span className="xn">
              {p?.spots ?? 0}/{total} {noun}
            </span>
          </button>
        )
      })}
      {off.length > 0 && (
        <p id="when-why" className="basis-full text-caption text-faint">
          {off.map((p) => PHASES.find((x) => x.value === p.phase)?.label).join(', ')}: none of their{' '}
          {noun} fall in this part of the game, so there is nothing to draw. A wider window may have
          some.
        </p>
      )}
    </div>
  )
}

/** The team's spots per minute of the game, the chosen phase lit; display only (the phase control above picks). */
export function Minutes({ m, noun, phase }: { m: MapOut; noun: string; phase?: MapPhase }) {
  const minutes = m.minutes ?? []
  if (minutes.length === 0) return null
  const total = minutes.reduce((a, x) => a + x.spots, 0)
  const top = Math.max(1, ...minutes.map((x) => x.spots))
  const peak = minutes.find((x) => x.spots === top)!
  const last = minutes[minutes.length - 1].minute
  const p = m.phases?.find((x) => x.phase === phase)
  const lit = (minute: number) =>
    !p || (minute * 60 >= p.from_s && (p.to_s == null || minute * 60 < p.to_s))
  return (
    <Block
      title={`Their ${noun} by minute of the game`}
      aside={
        <span className="xn ml-auto">
          Most at minute {peak.minute}: {peak.spots}/{total} {noun}
        </span>
      }
      className="mt-[18px]"
    >
      <div
        role="img"
        aria-label={`${noun} per minute from minute ${minutes[0].minute} to ${last}; most at minute ${peak.minute}, ${peak.spots} of ${total}.`}
        className="flex h-16 items-end gap-px"
      >
        {minutes.map((x) => (
          <span
            key={x.minute}
            title={`Minute ${x.minute}: ${x.spots}/${total} ${noun}`}
            className={cn(
              'min-w-0 flex-1 rounded-t-[2px]',
              lit(x.minute) ? 'bg-chart-1' : 'bg-track',
            )}
            style={{ height: `${Math.max(4, (100 * x.spots) / top)}%` }}
          />
        ))}
      </div>
      <ul className="sr-only">
        {minutes.map((x) => (
          <li key={x.minute}>
            Minute {x.minute}: {x.spots} of {total} {noun}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex justify-between text-caption text-faint">
        <span>{minutes[0].minute} min</span>
        <span>{last} min</span>
      </div>
      <p className="mt-1 text-caption text-faint">
        Every minute with one of their {noun} is counted, over all {m.games} games.
      </p>
    </Block>
  )
}
