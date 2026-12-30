import type { ReactNode } from 'react'
import type { MapOut, MapPhase } from '@/api/generated'
import { GapChart } from '@/components/shared/gap-chart'
import { Block, Seg } from '@/components/shared/layout'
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

const SPAN = 5

export function Minutes({ m, noun, phase }: { m: MapOut; noun: string; phase?: MapPhase }) {
  const p = m.phases?.find((x) => x.phase === phase)
  const minutes = (m.minutes ?? []).filter(
    ({ minute }) => !p || (minute * 60 >= p.from_s && (p.to_s == null || minute * 60 < p.to_s)),
  )
  if (minutes.length === 0) return null
  const games = Math.max(m.team_games, 1)
  const step = (from: number, spots: number, title: string, label: ReactNode) => ({
    key: String(from),
    label: <span className="flex h-lh justify-center whitespace-nowrap">{label}</span>,
    gap: spots / games,
    text: (spots / games).toFixed(1),
    tip: tip(`${title}: ${(spots / games).toFixed(2)} ${noun} a game`, unitCount(m.team_games)),
  })
  const single = minutes.map(({ minute, spots }) =>
    step(
      minute,
      spots,
      `Minute ${minute}`,
      minute > 0 && minute % SPAN === 0 ? `${minute} min` : null,
    ),
  )
  const starts = [...new Set(minutes.map(({ minute }) => SPAN * Math.floor(minute / SPAN)))]
  const spans = starts.map((from) => {
    const to = from + SPAN
    const inside = minutes.filter(({ minute }) => minute >= from && minute < to)
    return step(
      from,
      inside.reduce((sum, x) => sum + x.spots, 0),
      `Minutes ${from} to ${to}`,
      <>
        {to}
        <span className="hidden whitespace-pre @md:inline"> min</span>
      </>,
    )
  })
  return (
    <Block
      mark="ward"
      title={`When do their ${noun} come?`}
      lead="The higher the dot, the more of them at that time."
      sub={`${noun[0].toUpperCase()}${noun.slice(1)} in each minute, or in the five minutes up to the mark when there is less room, as an average a game on both sides.`}
    >
      <div className="@container">
        <div className="hidden @3xl:block">
          <GapChart plain dense steps={single} least={0.1} axis="Minute of the game" />
        </div>
        <div className="@3xl:hidden">
          <GapChart plain steps={spans} least={0.1} axis="Minute of the game" />
        </div>
      </div>
    </Block>
  )
}
