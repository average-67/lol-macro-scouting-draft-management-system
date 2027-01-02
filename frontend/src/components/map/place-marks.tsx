import type { ReactNode } from 'react'
import { lostAt, type RiftPlace } from '@/lib/map/places'
import { percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { PLATE } from './rift-marks'

export const MARKED = 6

type PlaceMarksProps = {
  places: RiftPlace[]
  icon: ReactNode
  fights?: boolean
  active?: string
  toScreen?: (u: number, v: number) => { fx: number; fy: number }
}

export const PlaceMarks = ({
  places,
  icon,
  fights,
  active,
  toScreen = (fx, fy) => ({ fx, fy }),
}: PlaceMarksProps) =>
  places
    .filter((p, i) => i < MARKED || p.name === active)
    .toReversed()
    .map(({ name, share, top }) => {
      const { fx, fy } = toScreen(top.u, top.v)
      return (
        <span
          key={name}
          aria-hidden
          className={cn(
            'absolute grid -translate-1/2 place-items-center drop-shadow-[0_0_1px_var(--background)] motion-safe:transition-[left,top] motion-safe:duration-250 [&>svg]:size-4',
            fights ? (lostAt(share) ? 'text-chart-2' : 'text-chart-1') : 'text-foreground',
            active === name && 'z-1 [&>svg]:size-5',
            active && active !== name && 'opacity-40',
          )}
          style={{ left: `${100 * fx}%`, top: `${100 * fy}%` }}
        >
          {icon}
          <span
            className={cn(
              PLATE,
              'absolute top-full left-1/2 -translate-x-1/2 font-semibold text-foreground tabular-nums',
              active === name && 'outline outline-foreground',
            )}
          >
            {percentText(share)}
          </span>
        </span>
      )
    })
