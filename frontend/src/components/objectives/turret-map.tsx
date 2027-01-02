import type { Turret } from '@/api/generated'
import { at } from '@/components/map/replay'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { PLATE, RiftMap } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/pictures/glyph'
import { type Landmark, STRUCTURES } from '@/lib/map/rift'
import { isSmall, pct, percentText } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { clockRow } from '@/lib/stats/tip-rows'
import { tipOn } from '@/lib/app/tips/tips'
import { cn } from '@/lib/utils'
import { TURRET } from './objective-data'

const LOW = 0.88

const own = (m: Landmark) => m.kind === 'turret' && !!m.id
const KEPT = new Set<Landmark['kind']>(['nexus', 'dragon', 'baron'])

function turretCard(t: Turret, took: boolean) {
  const seconds = took ? t.clock_s : t.lost_clock_s
  return shareCard(TURRET(t.turret), took ? t.took : t.lost, {
    sub: took ? 'Games they took it' : 'Games they lost it',
    league: took ? t.league : undefined,
    look: took ? 'bg-chart-1' : 'bg-chart-2',
    rows: seconds === null ? [] : [clockRow('Usually at', seconds, t.league_clock_s)],
  })
}

type TurretMapProps = { turrets: Turret[] }

export function TurretMap({ turrets }: TurretMapProps) {
  const falls = STRUCTURES.filter(own).flatMap((m) => {
    const t = turrets.find((x) => x.turret === m.id)
    if (!t) return []
    return { u: m.u, v: m.v, w: m.side === 'red' ? pct(t.took) : -pct(t.lost) }
  })
  return (
    <RiftMap skip={(m) => !KEPT.has(m.kind)}>
      <HeatLayer points={falls} against />
      <ul aria-label="Turrets on the map">
        {STRUCTURES.filter(own).map((m) => {
          const t = turrets.find((x) => x.turret === m.id)
          if (!t) return null
          const took = m.side === 'red'
          const share = took ? t.took : t.lost
          return (
            <li
              key={`${m.side}${m.id}`}
              {...tipOn(turretCard(t, took))}
              tabIndex={0}
              className={cn(
                'absolute flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-ring',
                m.v > LOW
                  ? '-translate-x-2 -translate-y-1/2'
                  : '-translate-x-1/2 -translate-y-2 flex-col',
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
