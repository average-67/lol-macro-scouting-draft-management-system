import { Skull, X } from 'lucide-react'
import { MinorKind, type OneGameOut, type StepWho, TakeKind } from '@/api/generated'
import { TEXT } from '@/components/draft/room/sides'
import { at, type Place, placeAt, type Track } from '@/components/map/replay'
import { Landmarks } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/pictures/glyph'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { PITS, type RiftSide, STRUCTURES } from '@/lib/map/rift'
import { cn } from '@/lib/utils'
import { DRAGON_TONE, isDown, sidesOf, TAKE_MARK } from './game-facts'

const FLASH = 45
const WARD_SHOWN = 90
const WARD_FADE = 30

type Spot = Pick<Place, 'u' | 'v'>

type Flash = Spot & { key: string; who: StepWho; mark: GlyphName; tone?: string }

const pit = (kind: 'dragon' | 'baron') => PITS.find((p) => p.kind === kind)!

function turret(side: RiftSide, id: string) {
  return STRUCTURES.find((m) => m.kind === 'turret' && m.side === side && m.id === id)
}

function flashes(one: OneGameOut, tracks: Track[], t: number): Flash[] {
  const sides = sidesOf(one)
  const fresh = (e: { t: number }) => e.t <= t && t - e.t < FLASH
  const standing = (who: StepWho, name: string | null, when: number) => {
    const track = name && tracks.find((x) => x.key === `${who}${name}`)
    return track ? placeAt({ steps: track.steps, out: [] }, when) : undefined
  }
  const lost = (who: StepWho): RiftSide => (sides[who] === 'blue' ? 'red' : 'blue')
  const out: Flash[] = []
  one.takes.forEach((x, i) => {
    if (!fresh(x)) return
    const fallen = one.takes
      .slice(0, i + 1)
      .filter((y) => y.kind === x.kind && y.who === x.who && y.lane === x.lane).length
    const spot =
      x.kind === TakeKind.tower
        ? turret(lost(x.who), `${x.lane}${fallen}`)
        : x.kind === TakeKind.inhibitor
          ? STRUCTURES.find((m) => m.side === lost(x.who) && m.kind === x.kind && m.id === x.lane)
          : x.kind === TakeKind.dragon
            ? pit('dragon')
            : x.kind === TakeKind.atakhan
              ? undefined
              : pit('baron')
    const where = spot ?? standing(x.who, x.name, x.t)
    if (where)
      out.push({
        ...where,
        key: `take${i}`,
        who: x.who,
        mark: TAKE_MARK[x.kind],
        tone: x.dragon ? DRAGON_TONE[x.dragon] : undefined,
      })
  })
  one.minor.forEach((x, i) => {
    if (!fresh(x)) return
    const where =
      x.kind === MinorKind.plate
        ? turret(lost(x.who), `${x.lane}${x.tier}`)
        : standing(x.who, x.name, x.t)
    if (where)
      out.push({
        ...where,
        key: `minor${i}`,
        who: x.who,
        mark: x.kind === MinorKind.plate ? 'turret' : 'camp',
      })
  })
  return out
}

type GroundProps = {
  one: OneGameOut
  tracks: Track[]
  t: number
  on: (layer: string) => boolean
}

export function Ground({ one, tracks, t, on }: GroundProps) {
  const sides = sidesOf(one)
  const kills = on('kills') ? one.fights.filter((k) => k.t <= t) : []
  const wards = on('wards') ? one.wards.filter((w) => w.t <= t && t - w.t < WARD_SHOWN) : []
  return (
    <>
      <Landmarks skip={(m) => isDown(m, one.takes, sides, t)} />
      {wards.map((w, i) => (
        <span
          key={`${w.t}${w.who}${i}`}
          aria-hidden
          className={cn('absolute -translate-1/2', TEXT[sides[w.who]])}
          style={{ ...at(w), opacity: Math.min(1, (WARD_SHOWN - (t - w.t)) / WARD_FADE) }}
        >
          <Glyph name="ward" className="size-3 @md:size-4" />
        </span>
      ))}
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full"
      >
        {kills.map(
          (k) =>
            k.origin &&
            t - k.t < FLASH && (
              <line
                key={`${k.t}${k.victim}`}
                x1={k.origin.u}
                y1={k.origin.v}
                x2={k.u}
                y2={k.v}
                stroke="currentColor"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                className={TEXT[sides[k.who]]}
              />
            ),
        )}
      </svg>
      {kills.map((k) => (
        <span
          key={`${k.t}${k.victim}`}
          aria-hidden
          className={cn('absolute -translate-1/2', TEXT[sides[k.who]])}
          style={at(k)}
        >
          {t - k.t < FLASH ? (
            <X strokeWidth={4} className="size-5 motion-safe:animate-pulse" />
          ) : (
            <Skull className="size-3 opacity-45" />
          )}
        </span>
      ))}
      {on('objectives') &&
        flashes(one, tracks, t).map((f) => (
          <span
            key={f.key}
            aria-hidden
            data-tone={f.tone ?? TONE[f.mark]}
            className={cn('absolute -translate-1/2', TEXT[sides[f.who]])}
            style={at(f)}
          >
            <span className="grid size-8 place-items-center rounded-full border-2 border-current bg-background/85 motion-safe:animate-pulse">
              <Glyph name={f.mark} className="size-5 text-tone" />
            </span>
          </span>
        ))}
    </>
  )
}
