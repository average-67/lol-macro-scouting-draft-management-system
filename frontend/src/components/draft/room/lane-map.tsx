import type { Role } from '@/api/generated'
import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { Landmarks, RIFT_FLOOR } from '@/components/map/rift-marks'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { tipOn } from '@/lib/app/tips/tips'
import { type Game, ROLES, type Roles, seatsOf, type Side } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { RING } from './sides'

const SPOT: Record<Role, readonly [x: number, y: number]> = {
  top: [10, 36],
  jungle: [27, 47],
  mid: [42, 58],
  bot: [56, 91],
  support: [69, 91],
}

type LaneMapProps = { game: Game; gameNo: number; roles: Roles }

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
      className="relative aspect-square h-65 min-h-0 overflow-hidden rounded-lg ring-1 ring-white/20"
    >
      <PixelPicture src={MAP_IMAGE} className={RIFT_FLOOR} />
      <Landmarks />
      {pins.map(({ side, role, champion, at }) => (
        <span
          key={side + role}
          {...tipOn({
            title: champion,
            sub: `${ROLES[role]}, ${side} side`,
          })}
          className={cn(
            'absolute aspect-square w-1/8 -translate-1/2 overflow-hidden rounded-full border-[0.125rem] shadow-2',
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
