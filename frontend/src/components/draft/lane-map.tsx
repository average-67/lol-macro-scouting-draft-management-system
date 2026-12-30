import type { Role } from '@/api/generated'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/champion-icon'
import { tipOn } from '@/lib/app/tips'
import { type Game, ROLES, type Roles, seatsOf, type Side } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { RING } from './sides'

/** Where the blue player of a role starts, in percent of the map. Red stands on the other side of the lane. */
const SPOT: Record<Role, readonly [x: number, y: number]> = {
  top: [10, 36],
  jungle: [27, 47],
  mid: [42, 58],
  bot: [56, 91],
  support: [69, 91],
}

type LaneMapProps = { game: Game; gameNo: number; roles: Roles }

/** The ten champions where they start: who meets whom. */
export function LaneMap({ game, gameNo, roles }: LaneMapProps) {
  const pins = (['blue', 'red'] as Side[]).flatMap((side) =>
    [...seatsOf(game, game[side], gameNo, roles)].map(([role, { champion }]) => {
      const [x, y] = SPOT[role]
      return { side, role, champion, at: side === 'blue' ? [x, y] : [y, x] }
    }),
  )
  return (
    <figure
      aria-label="Who meets whom"
      className="relative aspect-square w-full max-w-[260px] overflow-hidden rounded-lg ring-1 ring-white/20"
    >
      <img src={MAP_IMAGE} alt="" className="absolute inset-0 size-full opacity-60" />
      {pins.map(({ side, role, champion, at }) => (
        <span
          key={side + role}
          {...tipOn<HTMLSpanElement>({
            title: champion,
            sub: `${ROLES[role]}, ${side} side`,
            picture: <ChampionIcon name={champion} size={36} bare />,
          })}
          className={cn(
            'absolute size-8 -translate-1/2 overflow-hidden rounded-full border-2 shadow-2',
            RING[side],
          )}
          style={{ left: `${at[0]}%`, top: `${at[1]}%` }}
        >
          <ChampionIcon name={champion} className="!size-full rounded-full" />
        </span>
      ))}
    </figure>
  )
}
