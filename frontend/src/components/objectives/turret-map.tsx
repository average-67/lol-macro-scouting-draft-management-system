import type { ObjectivesOut, Turret } from '@/api/generated'
import { at, PLATE, RiftMap, type Tones } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/glyph'
import { type Landmark, PITS, STRUCTURES } from '@/lib/map/rift'
import { isSmall, percentText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, shareTip, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { TURRET } from './objective-data'

const OURS: Tones = { blue: 'text-negative', red: 'text-chart-1' }
const own = (m: Landmark) => (m.kind === 'turret' && !!m.id) || m.kind === 'dragon'

const turretTip = (t: Turret, took: boolean) =>
  took
    ? tip(
        `They take: ${TURRET(t.turret)}`,
        gamesLine(t.took),
        againstLine(t.took, t.league),
        t.clock_s !== null &&
          `Usually at ${clock(t.clock_s)}, ${clockGap(t.clock_s, t.league_clock_s)}`,
      )
    : tip(
        `They lose: ${TURRET(t.turret)}`,
        gamesLine(t.lost),
        t.lost_clock_s !== null && `Usually at ${clock(t.lost_clock_s)}`,
      )

export function TurretMap({
  turrets,
  dragons,
}: {
  turrets: Turret[]
  dragons: ObjectivesOut['dragon_share']
}) {
  const pit = PITS.find((m) => m.kind === 'dragon')!
  return (
    <RiftMap tones={OURS} skip={own}>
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
                'absolute flex -translate-x-1/2 -translate-y-2 flex-col items-center',
                isSmall(share) ? 'text-muted-foreground' : OURS[m.side!],
              )}
              style={at(m)}
            >
              <Glyph name="turret" className="size-4 drop-shadow-[0_0_1px_var(--background)]" />
              <span className={cn(PLATE, 'text-foreground tabular-nums')}>
                <span className="sr-only">
                  {took ? 'They take' : 'They lose'} the {TURRET(t.turret)}:{' '}
                </span>
                {percentText(share)}
              </span>
            </li>
          )
        })}
        <li
          data-tip={shareTip('Dragons they take', dragons.dragons, dragons.league, 'dragons')}
          className="absolute flex -translate-x-1/2 -translate-y-2 flex-col items-center"
          style={at(pit)}
        >
          <Glyph name="dragon" className="size-4" />
          <span className={cn(PLATE, 'tabular-nums')}>Dragons {percentText(dragons.dragons)}</span>
        </li>
      </ul>
    </RiftMap>
  )
}
