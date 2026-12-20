import { LineCore, type LinePoint } from './line-core'

/** Team against league at each checkpoint minute. `unit` is the measure's own unit, e.g. " gold". */
export function CheckpointLine({
  team,
  league,
  unit,
  title = 'By checkpoint, team against league',
}: {
  team: (LinePoint & { minute: number })[]
  league: { minute: number; value: number }[]
  unit: string
  title?: string
}) {
  const label = (m: number) => `${m} min`
  return (
    <LineCore
      title={title}
      unit={unit}
      series={[
        {
          name: 'League',
          kind: 'base',
          points: league.map((p) => ({ label: label(p.minute), value: p.value })),
        },
        { name: 'Team', kind: 'team', points: team.map((p) => ({ ...p, label: label(p.minute) })) },
      ]}
    />
  )
}
