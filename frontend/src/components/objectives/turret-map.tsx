import type { FirstSide, Turret } from '@/api/generated'
import { at, PLATE, RiftMap, SIDES } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/glyph'
import { type Landmark, PITS, STRUCTURES } from '@/lib/map/rift'
import { isSmall, rateText } from '@/lib/stats/shapes'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, clock, clockLine } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { FIRST, TURRET } from './objective-data'

type Epic = 'dragon' | 'herald' | 'grubs'
const PIT: Partial<Record<Landmark['kind'], Epic[]>> = {
  dragon: ['dragon'],
  baron: ['herald', 'grubs'], // they live there before Baron
}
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

type TurretMapProps = { turrets: Turret[]; firsts: FirstSide[] }

export function TurretMap({ turrets, firsts }: TurretMapProps) {
  return (
    <RiftMap skip={(m) => own(m) || !!PIT[m.kind]}>
      <ul aria-label="Turrets and monsters on the map">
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
                isSmall(share) ? 'text-muted-foreground' : SIDES[m.side!],
              )}
              style={at(m)}
            >
              <Glyph name="turret" className="size-4 drop-shadow-[0_0_1px_var(--background)]" />
              <span className={cn(PLATE, 'font-semibold text-foreground tabular-nums')}>
                <span className="sr-only">
                  {took ? 'They take' : 'They lose'} the {TURRET(t.turret)}:{' '}
                </span>
                {rateText(share)}
              </span>
            </li>
          )
        })}
        {PITS.map((m) => (
          <li
            key={m.kind}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col gap-0.5"
            style={at(m)}
          >
            {PIT[m.kind]?.map((name) => {
              const f = firsts.find((x) => x.first === name)
              return (
                f && (
                  <span
                    key={name}
                    data-tip={tip(
                      `They take the first ${FIRST[name]}`,
                      gamesLine(f.took),
                      againstLine(f.took, f.league && 100 * f.league.share),
                    )}
                    className={cn(PLATE, 'flex items-center gap-1 font-semibold tabular-nums')}
                  >
                    <Glyph name={name} className="size-3.5" />
                    <span className="sr-only">First </span>
                    {capitalise(FIRST[name])} {rateText(f.took)}
                  </span>
                )
              )
            })}
          </li>
        ))}
      </ul>
    </RiftMap>
  )
}
