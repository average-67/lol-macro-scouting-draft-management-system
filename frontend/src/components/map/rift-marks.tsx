import type { ReactNode } from 'react'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { Glyph } from '@/components/shared/pictures/glyph'
import { CAMPS, type Landmark, PITS, type RiftSide, STRUCTURES } from '@/lib/map/rift'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'
import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { at } from './replay'

const SIDES: Record<RiftSide, string> = { blue: 'text-rift-blue', red: 'text-rift-red' }
const DIAMOND = 'rotate-45 border border-background bg-tone'

const LOOK: Record<Landmark['kind'], string> = {
  turret: 'size-2.5 @min-[24rem]:size-4',
  inhibitor: 'size-2 @min-[24rem]:size-3',
  nexus: 'size-3 @min-[24rem]:size-5',
  dragon: 'size-4 @min-[24rem]:size-5',
  baron: 'size-4 @min-[24rem]:size-5',
  buff: 'size-2.5 @min-[24rem]:size-3.5',
  camp: 'size-1.5 @min-[24rem]:size-2.5',
  scuttle: 'size-1.5 @min-[24rem]:size-2.5',
}

const MarkOf = ({ kind }: Pick<Landmark, 'kind'>) =>
  kind === 'buff' || kind === 'camp' || kind === 'scuttle' ? (
    <span data-tone={kind === 'scuttle' ? 'cyan' : 'orange'} className={cn(DIAMOND, LOOK[kind])} />
  ) : (
    <Glyph name={kind} className={LOOK[kind]} />
  )

type Pit = 'dragon' | 'baron'
const PIT_NAME: Record<Pit, string> = { dragon: 'Dragon', baron: 'Baron' }

export const PLATE = 'rounded-xs bg-background/80 px-1 text-mark whitespace-nowrap'

export const RIFT_FLOOR =
  'size-full [filter:grayscale(0.85)_brightness(0.46)_contrast(1.1)] in-data-[theme=light]:[filter:grayscale(1)_invert(1)_brightness(1.25)_contrast(0.7)] in-data-[theme=light]:opacity-45 [.paper_&]:opacity-45 [.paper_&]:[filter:grayscale(1)_invert(1)_brightness(1.25)_contrast(0.7)] [[data-sheet=dark]_.paper_&]:opacity-100 [[data-sheet=dark]_.paper_&]:[filter:grayscale(0.85)_brightness(0.46)_contrast(1.1)] [:is(.rp-pic,.stage)_&]:opacity-100! [:is(.rp-pic,.stage)_&]:[filter:grayscale(0.85)_brightness(0.46)_contrast(1.1)]!'

const BASE = 'absolute bg-background'

type LandmarksProps = {
  skip?: (m: Landmark) => boolean
  mark?: (m: Landmark) => ReactNode
}

export function Landmarks({ skip, mark }: LandmarksProps) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 @container">
      {[...CAMPS, ...STRUCTURES, ...PITS]
        .filter((m) => !skip?.(m))
        .map((m) => (
          <span
            key={`${m.kind}${m.u}`}
            {...tipOn(m.side ? undefined : (m.id ?? PIT_NAME[m.kind as Pit]))}
            className={cn(
              'pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center drop-shadow-[0_0_1px_var(--background)]',
              m.side ? SIDES[m.side] : 'text-foreground',
            )}
            style={at(m)}
          >
            {mark?.(m) || <MarkOf kind={m.kind} />}
            {(m.kind === 'dragon' || m.kind === 'baron') && (
              <span className={cn(PLATE, 'absolute top-full mt-0.5 @max-[24rem]:hidden')}>
                {PIT_NAME[m.kind]}
              </span>
            )}
          </span>
        ))}
    </span>
  )
}

type RiftMapProps = {
  skip?: (m: Landmark) => boolean
  className?: string
  children: ReactNode
}

export const RiftMap = ({ skip, className, children }: RiftMapProps) => (
  <div className={cn('floor relative aspect-square w-full overflow-hidden rounded-md', className)}>
    <PixelPicture src={MAP_IMAGE} className={RIFT_FLOOR} />
    <Landmarks skip={skip} />
    <span className={cn(PLATE, BASE, 'bottom-0 left-0', SIDES.blue)}>Their base</span>
    <span className={cn(PLATE, BASE, 'top-0 right-0', SIDES.red)}>Enemy base</span>
    {children}
  </div>
)
