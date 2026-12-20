import { LineCore, type LinePoint, type LineSeries } from './line-core'

/** Win chance (percent) over draft steps, with the base line (before the draft) dashed. No band. */
export function StepLine({
  points,
  base,
  title = 'Win chance by draft step',
}: {
  points: LinePoint[]
  base?: number
  title?: string
}) {
  const series: LineSeries[] = [{ name: 'Win chance', kind: 'team', points }]
  if (base !== undefined)
    series.push({
      name: 'Before the draft',
      kind: 'base',
      points: points.map((p) => ({ label: p.label, value: base })),
    })
  return <LineCore series={series} title={title} unit="%" />
}
