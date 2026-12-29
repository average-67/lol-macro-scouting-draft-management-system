import { Block } from '@/components/shared/layout'
import type { VisionBefore } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { unitCount } from '@/lib/text/units'

export function VisionBeforeTable({ rows }: { rows: VisionBefore[] }) {
  if (rows.length === 0) return null
  const left = rows[0].no_data_games
  return (
    <Block
      className="mt-(--g)"
      mark="ward"
      title="Do they ward before they take it?"
      few="takes"
      lead="Takes with a Control Ward there in time."
      sub={`Control Wards only. A record, not a forecast. Games from 2026-01 to 2026-06 are left out${left > 0 ? `: ${unitCount(left)} left out, placements undercounted` : ''}`}
    >
      <BarList
        unit="takes"
        items={rows.map((r) => ({
          key: r.objective,
          label: <span className="capitalize">{r.objective}</span>,
          name: `Ward before the ${r.objective}`,
          share: r.with_ward,
        }))}
      />
    </Block>
  )
}
