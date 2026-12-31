import { Block } from '@/components/shared/layout/block'
import type { VisionBefore } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { unitCount } from '@/lib/text/units'

export function VisionBeforeBlock({ rows }: { rows: VisionBefore[] }) {
  if (rows.length === 0) return null
  const left = rows[0].no_data_games
  return (
    <Block
      mark="ward"
      title="Do they ward before they take it?"
      few="takes"
      lead="Takes with a Control Ward there in time."
      sub={`Control Wards only. A record, not a forecast. ${left > 0 ? `${unitCount(left)}` : 'Games'} from January to June 2026 ${left === 1 ? 'is' : 'are'} left out: placements were undercounted.`}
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
