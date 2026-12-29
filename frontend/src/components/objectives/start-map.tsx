import type { Share } from '@/api/generated'
import { RiftMap } from '@/components/map/rift-marks'
import { gamesLine, tip } from '@/lib/stats/tip'
import { pct, percentText, xOfN } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

const HALVES = [
  {
    name: 'Top half',
    shape: '[clip-path:polygon(0_0,100%_0,0_100%)]',
    place: 'top-[22%] left-[14%]',
  },
  {
    name: 'Bottom half',
    shape: '[clip-path:polygon(100%_0,100%_100%,0_100%)]',
    place: 'right-[14%] bottom-[22%] text-right',
  },
]

/** The two halves of the map, brighter where the jungler starts more often. */
export function StartMap({ top }: { top: Share }) {
  const shares = [top, { count: top.total - top.count, total: top.total }]
  return (
    <RiftMap skip={() => true}>
      <ul aria-label="Where the jungler starts">
        {HALVES.map(({ name, shape, place }, i) => {
          const share = shares[i]!
          return (
            <li
              key={name}
              data-tip={tip(`Starts on the ${name.toLowerCase()}`, gamesLine(share))}
              className={cn('group absolute inset-0', shape)}
            >
              <span
                aria-hidden
                className="absolute inset-0 bg-brand transition-opacity group-hover:brightness-125"
                style={{ opacity: pct(share) / 220 }}
              />
              <span className={cn('absolute rounded-sm bg-card/85 px-2 py-1', place)}>
                <span className="block text-label text-muted-foreground">{name}</span>
                <span className="text-kpi leading-tight font-semibold tabular-nums">
                  {percentText(share)}
                </span>{' '}
                <span className="xn">{xOfN(share, 'games')}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </RiftMap>
  )
}
