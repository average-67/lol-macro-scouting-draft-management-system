import { useState } from 'react'
import type { Side } from '@/lib/draft/series'
import { splashOf } from '@/lib/game/head-art'
import { cn } from '@/lib/utils'

type StageArtProps = {
  icon?: string
  turn?: Side
}

const FIRST = 'Ahri'

const LIGHT = {
  blue: 'left-0 bg-[radial-gradient(ellipse_at_left,var(--rift-blue),transparent_70%)]',
  red: 'right-0 bg-[radial-gradient(ellipse_at_right,var(--rift-red),transparent_70%)]',
}

export function StageArt({ icon = FIRST, turn }: StageArtProps) {
  const src = splashOf(icon)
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
            'absolute inset-0 size-full object-cover object-[50%_22%]',
            i > 0 && 'stage-in',
          )}
        />
      ))}
      <span className="absolute inset-0 bg-[linear-gradient(to_right,rgb(5_6_9/0.82),rgb(5_6_9/0.5)_28%,rgb(5_6_9/0.5)_72%,rgb(5_6_9/0.82))]" />
      <span className="absolute inset-0 bg-[linear-gradient(rgb(5_6_9/0.45),transparent_35%,rgb(5_6_9/0.55)_78%,rgb(5_6_9/0.85))]" />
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
