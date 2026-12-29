import type { ReactNode } from 'react'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Glyph } from '@/components/shared/glyph'
import { type Landmark, PITS, type RiftSide, STRUCTURES } from '@/lib/map/rift'
import { cn } from '@/lib/utils'

/** As in the game: the own base is blue and bottom left, the enemy's red and top right. */
export const SIDES: Record<RiftSide, string> = { blue: 'text-rift-blue', red: 'text-rift-red' }
const SIZE = {
  turret: 'size-3',
  inhibitor: 'size-3',
  nexus: 'size-4',
  dragon: 'size-4',
  baron: 'size-4',
}
const PIT_NAME = { dragon: 'Dragon', baron: 'Baron' }

export const at = ({ u, v }: { u: number; v: number }) => ({
  left: `${u * 100}%`,
  top: `${v * 100}%`,
})
export const PLATE = 'rounded-xs bg-background/80 px-1 text-mark whitespace-nowrap'

const BASE = 'absolute bg-background'

export function Landmarks({ skip }: { skip?: (m: Landmark) => boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {[...STRUCTURES, ...PITS]
        .filter((m) => !skip?.(m))
        .map((m) => (
          <span
            key={`${m.kind}${m.side}${m.u}`}
            className={cn(
              'absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center drop-shadow-[0_0_1px_var(--background)]',
              m.side ? SIDES[m.side] : 'text-foreground',
            )}
            style={at(m)}
          >
            <Glyph name={m.kind} className={SIZE[m.kind]} />
            {(m.kind === 'dragon' || m.kind === 'baron') && (
              <span className={cn(PLATE, 'absolute top-full mt-0.5')}>{PIT_NAME[m.kind]}</span>
            )}
          </span>
        ))}
    </span>
  )
}

type RiftMapProps = {
  skip: (m: Landmark) => boolean
  className?: string
  children: ReactNode
}

/** The whole map with its landmarks, seen from the team's own base whichever side it played; the caller puts its numbers on top. */
export const RiftMap = ({ skip, className, children }: RiftMapProps) => (
  <div className={cn('relative aspect-square w-full overflow-hidden rounded-md', className)}>
    <img
      src={MAP_IMAGE}
      alt=""
      className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
    />
    <Landmarks skip={skip} />
    <span className={cn(PLATE, BASE, 'bottom-0 left-0', SIDES.blue)}>Their base</span>
    <span className={cn(PLATE, BASE, 'top-0 right-0', SIDES.red)}>Enemy base</span>
    {children}
  </div>
)
