import { useState } from 'react'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import type { Side } from '@/lib/draft/series'
import { splashOf } from '@/lib/game/head-art'
import { cn } from '@/lib/utils'

type StageArtProps = {
  /** Data Dragon name of the champion that is chosen, or was taken last */
  icon?: string
  banned?: boolean
  turn?: Side
}

const LIGHT = {
  blue: 'left-0 bg-[radial-gradient(ellipse_at_left,var(--rift-blue),transparent_70%)]',
  red: 'right-0 bg-[radial-gradient(ellipse_at_right,var(--rift-red),transparent_70%)]',
}

/** Behind the room: the champion it is about, before the first one the map; and light from the side whose turn it is. */
export function StageArt({ icon, banned, turn }: StageArtProps) {
  const src = icon ? splashOf(icon) : MAP_IMAGE
  const [layers, setLayers] = useState([src])
  if (layers.at(-1) !== src) setLayers([...layers.slice(-1), src])
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {layers.map((layer, i) => (
        <img
          key={layer}
          src={layer}
          alt=""
          className={cn(
            'absolute inset-0 size-full object-cover [mask-image:linear-gradient(black_20%,transparent)]',
            layer === MAP_IMAGE ? 'opacity-30 blur-[3px]' : 'object-[50%_22%] opacity-80',
            layer !== MAP_IMAGE && banned && 'grayscale',
            i > 0 && 'stage-in',
          )}
        />
      ))}
      <span className="absolute inset-0 bg-[linear-gradient(color-mix(in_oklab,var(--background)_50%,transparent),color-mix(in_oklab,var(--background)_78%,transparent)_30%)]" />
      {(['blue', 'red'] as const).map((side) => (
        <span
          key={side}
          className={cn(
            'absolute inset-y-0 w-[38%] transition-opacity duration-700',
            LIGHT[side],
            turn === side ? 'opacity-35' : 'opacity-10',
          )}
        />
      ))}
    </div>
  )
}
