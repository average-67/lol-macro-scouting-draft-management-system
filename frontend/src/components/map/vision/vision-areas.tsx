import { Block } from '@/components/shared/layout/block'
import { BarList } from '@/components/shared/charts/bars'
import type { Area } from '@/lib/map/areas'
import { isSmall } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { AREA_LABEL, type AreaRow } from './vision-data'

export function AreaShares({
  rows,
  noun,
  games,
  area,
  onArea,
}: {
  rows: AreaRow[]
  noun: string
  games: number
  area: Area | null
  onArea: (a: string) => void
}) {
  return (
    <Block
      mark="ward"
      title="Share by area"
      lead="Press one to filter the map."
      sub={`Share of their ${noun} by area of the map, ${unitCount(games)}.`}
    >
      <BarList
        unit={noun}
        hl={area ?? undefined}
        onPick={onArea}
        items={rows.map((r) => ({
          key: r.area,
          label: AREA_LABEL[r.area],
          share: r.rate,
          ref: r.league,
          note: isSmall(r.rate)
            ? undefined
            : `${(r.rate.count / Math.max(games, 1)).toFixed(1)} a game`,
        }))}
      />
    </Block>
  )
}
