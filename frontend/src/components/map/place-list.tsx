import type { ReactNode } from 'react'
import { BarList } from '@/components/shared/charts/bars'
import { lostAt, type RiftPlace } from '@/lib/map/places'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'

type PlaceListProps = {
  places: RiftPlace[]
  noun: string
  games: number
  icon: ReactNode
  fights?: boolean
  active?: string
  pinned: string
  onHover: (name?: string) => void
  onPick: (name: string) => void
}

export const PlaceList = ({
  places,
  noun,
  games,
  icon,
  fights,
  active,
  ...picks
}: PlaceListProps) => (
  <BarList
    stacked
    label="Places"
    unit={fights ? 'kills here' : noun}
    hl={active}
    {...picks}
    items={places.map(({ name, share, league }) => ({
      key: name,
      name,
      label: name,
      icon: (
        <span
          className={cn(
            'grid size-7 place-items-center rounded-sm bg-primary text-primary-foreground [&>svg]:size-4.5',
            fights && lostAt(share) && 'bg-chart-2',
          )}
        >
          {icon}
        </span>
      ),
      share,
      ref: league,
      fill: fights && lostAt(share) ? 'bg-chart-2' : undefined,
      note: fights
        ? `of ${unitCount(share.total, 'kills')} here`
        : `${(share.count / Math.max(games, 1)).toFixed(2)} a game, ${unitCount(games)}`,
    }))}
  />
)
