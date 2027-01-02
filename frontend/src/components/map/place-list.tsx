import type { ReactNode } from 'react'
import { BarList } from '@/components/shared/charts/bars'
import type { RiftPlace } from '@/lib/map/places'
import { unitCount } from '@/lib/text/units'

type PlaceListProps = {
  places: RiftPlace[]
  noun: string
  games: number
  icon: ReactNode
  active?: string
  pinned: string
  onHover: (name?: string) => void
  onPick: (name: string) => void
}

export const PlaceList = ({ places, noun, games, icon, active, ...picks }: PlaceListProps) => (
  <BarList
    stacked
    label="Places"
    unit={noun}
    hl={active}
    {...picks}
    items={places.map(({ name, share, league }) => ({
      key: name,
      name,
      label: name,
      icon: (
        <span className="grid size-7 place-items-center rounded-sm bg-primary text-primary-foreground [&>svg]:size-4.5">
          {icon}
        </span>
      ),
      share,
      ref: league,
      note: `${(share.count / Math.max(games, 1)).toFixed(2)} a game, ${unitCount(games)}`,
    }))}
  />
)
