import type { ReactNode } from 'react'
import { lostAt, type RiftPlace } from '@/lib/map/places'
import { percentText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { PLATE } from './rift-marks'

const MARKED = 6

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
            'absolute grid size-7 -translate-1/2 place-items-center rounded-sm border-[0.125rem] border-background bg-primary text-primary-foreground shadow-[0_2px_6px_rgb(var(--shadow-ink)/0.5)] motion-safe:transition-[left,top] motion-safe:duration-250 [&>svg]:size-4.5',
            fights && lostAt(share) && 'bg-chart-2',
            active === name && 'z-1 outline-2 outline-foreground',
            active && active !== name && 'opacity-40',
          )}
          style={{ left: `${100 * fx}%`, top: `${100 * fy}%` }}
        >
          {icon}
          <span
            className={cn(
              PLATE,
              'absolute top-full left-1/2 mt-0.5 -translate-x-1/2 font-bold text-foreground',
            )}
          >
            {percentText(share)}
          </span>
        </span>
      )
    })
