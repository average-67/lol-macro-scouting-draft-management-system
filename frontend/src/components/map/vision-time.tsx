import type { MapOut, MapPhase } from '@/api/generated'
import { Columns } from '@/components/shared/columns'
import { Block, Seg } from '@/components/shared/layout'
import { scaleTo } from '@/lib/stats/scale'
import { tip } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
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
    <Seg
      label="When"
      value={phase ?? 'all'}
      options={[
        ['all', 'Whole game'],
        ...drawn.map((x) => [x.value, `${x.label}, ${x.span}`] as const),
      ]}
      onChange={(p) => onPhase(p === 'all' ? undefined : p)}
    />
  )
}

export function Minutes({ m, noun, phase }: { m: MapOut; noun: string; phase?: MapPhase }) {
  const minutes = m.minutes ?? []
  if (minutes.length === 0) return null
  const games = Math.max(m.team_games, 1)
  const mean = (n: number) => (n / games).toFixed(2)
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
      <Columns
        sm
        label={`${noun[0].toUpperCase()}${noun.slice(1)} per minute`}
        scale={scaleTo(top / games, 2)}
        ends={[`${minutes[0].minute} min`, `${last} min`]}
        steps={minutes.map((x) => ({
          key: String(x.minute),
          tip: tip(`Minute ${x.minute}: ${mean(x.spots)} ${noun} a game`, unitCount(m.team_games)),
          parts: [
            {
              key: 'spots',
              value: x.spots / games,
              fill: lit(x.minute) ? 'bg-bar' : 'bg-track',
            },
          ],
        }))}
      />
    </Block>
  )
}
