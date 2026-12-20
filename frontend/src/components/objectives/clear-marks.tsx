import type { FirstClear } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { TimelineMark } from '@/components/viz/timeline-strip'

/** One icon per jungle champion at its median first-clear clock; champions under 2 games have no clock and are left out. */
export const clearMarks = (list: FirstClear[]): TimelineMark[] =>
  list.flatMap((c) =>
    c.median_s == null
      ? []
      : [
          {
            label: c.champion,
            seconds: c.median_s,
            sample: { count: c.games, total: c.games },
            icon: <ChampionIcon name={c.champion} size={16} />,
          },
        ],
  )
