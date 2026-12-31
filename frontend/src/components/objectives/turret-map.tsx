import type { Turret } from '@/api/generated'
import { at } from '@/components/map/replay'
import { PLATE, RiftMap } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/glyph'
import { type Landmark, STRUCTURES } from '@/lib/map/rift'
import { isSmall, percentText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { clock, clockLine } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { TURRET } from './objective-data'

const LOW = 0.88

const own = (m: Landmark) => m.kind === 'turret' && !!m.id

const turretTip = (t: Turret, took: boolean) =>
  took
    ? tip(
        `They take: ${TURRET(t.turret)}`,
        gamesLine(t.took),
        againstLine(t.took, t.league),
        t.clock_s !== null && `Usually at ${clock(t.clock_s)}`,
        clockLine(t.clock_s, t.league_clock_s),
      )
    : tip(
        `They lose: ${TURRET(t.turret)}`,
        gamesLine(t.lost),
        t.lost_clock_s !== null && `Usually at ${clock(t.lost_clock_s)}`,
      )

type TurretMapProps = { turrets: Turret[] }

export function TurretMap({ turrets }: TurretMapProps) {
  return (
    <RiftMap skip={own}>
      <ul aria-label="Turrets on the map">
        {STRUCTURES.filter(own).map((m) => {
          const t = turrets.find((x) => x.turret === m.id)
          if (!t) return null
          const took = m.side === 'red'
          const share = took ? t.took : t.lost
          return (
            <li
              key={`${m.side}${m.id}`}
              data-tip={turretTip(t, took)}
              className={cn(
                'absolute flex items-center',
                m.v > LOW
                  ? '-translate-x-2 -translate-y-1/2'
                  : '-translate-x-1/2 -translate-y-2 flex-col',
                took ? 'text-chart-1' : 'text-chart-2',
              )}
              style={at(m)}
            >
              <Glyph
                name="turret"
                className={cn(
                  'size-4 drop-shadow-[0_0_1px_var(--background)]',
                  isSmall(share) && 'opacity-few',
                )}
              />
              <span className={cn(PLATE, 'font-semibold text-foreground tabular-nums')}>
                <span className="sr-only">
                  {took ? 'They take' : 'They lose'} the {TURRET(t.turret)}:{' '}
                </span>
                {percentText(share)}
              </span>
            </li>
          )
        })}
      </ul>
    </RiftMap>
  )
}
