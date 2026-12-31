import { Skull } from 'lucide-react'
import { MinorKind, type OneGameOut, StepWho, type Take, TakeKind } from '@/api/generated'
import { TEXT } from '@/components/draft/room/sides'
import { KillMarks } from '@/components/map/kill-marks'
import { at, type Place, placeAt, type Track } from '@/components/map/replay'
import { Landmarks } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/pictures/glyph'
import type { GlyphName } from '@/lib/game/glyphs'
import { TONE } from '@/lib/game/tones'
import { tipOn } from '@/lib/app/tips/tips'
import { CAMPS, type Landmark, type RiftSide, STRUCTURES } from '@/lib/map/rift'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { brokenBy, DRAGON_TONE, killText, sidesOf, TAKE_MARK, takeName } from './game-facts'

const FLASH = 45
const BADGE_SHOWN = 90
const SCUTTLE_SHOWN = 60
const WARD_SHOWN = 90
const WARD_FADE = 30
const KILL_SHOWN = 120

export const ALL_KILLS = 'all-kills'

type Spot = Pick<Place, 'u' | 'v'>

type Flash = Spot & { key: string; who: StepWho; mark: GlyphName; name: string }

const DIAMOND = 'size-3 rotate-45 border-2 border-current bg-muted-foreground/60'
const RUIN: Partial<Record<Landmark['kind'], string>> = {
  turret: 'size-5 [&_svg]:size-3',
  inhibitor: 'size-4 [&_svg]:size-2.5',
  nexus: 'size-6 [&_svg]:size-4',
}
const RING =
  'relative grid place-items-center rounded-full border-2 border-current bg-background/90'

const turret = (side: RiftSide, id: string) =>
  STRUCTURES.find((m) => m.kind === 'turret' && m.side === side && m.id === id)

const scuttleNear = ({ u, v }: Spot) =>
  CAMPS.filter((c) => c.kind === 'scuttle').reduce((a, b) =>
    Math.hypot(a.u - u, a.v - v) <= Math.hypot(b.u - u, b.v - v) ? a : b,
  )

const PIT_OF: Partial<Record<TakeKind, Landmark['kind']>> = {
  [TakeKind.dragon]: 'dragon',
  [TakeKind.grubs]: 'baron',
  [TakeKind.herald]: 'baron',
  [TakeKind.baron]: 'baron',
}

type Teams = Record<StepWho, string>

function standing(tracks: Track[], who: StepWho, name: string | null, when: number) {
  const track = name && tracks.find((x) => x.key === `${who}${name}`)
  return track ? placeAt({ steps: track.steps, out: [] }, when) : undefined
}

const said = (x: { t: number; name: string | null; who: StepWho }, what: string, teams: Teams) =>
  `${what}, ${x.name ? `${x.name}, ` : ''}${teams[x.who]}, ${clock(x.t)}`

function flashes(one: OneGameOut, tracks: Track[], t: number, teams: Teams): Flash[] {
  const sides = sidesOf(one)
  const fresh = (e: { t: number }) => e.t <= t && t - e.t < FLASH
  const lost = (who: StepWho): RiftSide => (sides[who] === 'blue' ? 'red' : 'blue')
  const out: Flash[] = []
  one.takes.forEach((x, i) => {
    if (x.kind !== TakeKind.atakhan || !fresh(x)) return
    const where = standing(tracks, x.who, x.name, x.t)
    if (where)
      out.push({
        ...where,
        key: `take${i}`,
        who: x.who,
        mark: TAKE_MARK[x.kind],
        name: said(x, takeName(x), teams),
      })
  })
  one.minor.forEach((x, i) => {
    if (x.kind !== MinorKind.plate || !fresh(x)) return
    const where = turret(lost(x.who), `${x.lane}${x.tier}`)
    if (where)
      out.push({
        ...where,
        key: `minor${i}`,
        who: x.who,
        mark: 'turret',
        name: said(x, 'Turret plate', teams),
      })
  })
  return out
}

type StateProps = {
  one: OneGameOut
  tracks: Track[]
  t: number
  teams: Teams
  objectives: boolean
}

function stateOf({ one, tracks, t, teams, objectives }: StateProps) {
  const sides = sidesOf(one)
  const ruin = (m: Landmark) => {
    const by = brokenBy(m, one, t)
    if (!by) return undefined
    const what = m.kind === 'turret' ? 'Turret broken' : `${m.kind} broken`
    return (
      <span
        {...tipOn(said(by, what[0]!.toUpperCase() + what.slice(1), teams))}
        className={cn(RING, RUIN[m.kind], TEXT[sides[by.who]])}
      >
        <Glyph name="rubble" className="text-muted-foreground" />
        {t - by.t < FLASH && (
          <span className="absolute -inset-1 rounded-full border-2 border-current motion-safe:animate-ping" />
        )}
      </span>
    )
  }
  const scuttle = (m: Landmark) => {
    const by = one.minor.findLast((x) => {
      if (x.kind !== MinorKind.scuttle || x.t > t || t - x.t >= SCUTTLE_SHOWN) return false
      const taker = standing(tracks, x.who, x.name, x.t)
      return taker !== undefined && scuttleNear(taker).u === m.u
    })
    return (
      by && (
        <span
          {...tipOn(said(by, 'Scuttle crab taken', teams))}
          className={cn(DIAMOND, TEXT[sides[by.who]])}
        />
      )
    )
  }
  const count = (who: StepWho) =>
    one.takes.filter((x) => x.kind === TakeKind.dragon && x.who === who && x.t <= t).length
  const pit = (m: Landmark) => {
    const last: Take | undefined = one.takes.findLast(
      (x) => PIT_OF[x.kind] === m.kind && x.t <= t && t - x.t < BADGE_SHOWN,
    )
    const dragons = m.kind === 'dragon' && count(StepWho.team) + count(StepWho.opponent) > 0
    if (!last && !dragons) return undefined
    const mark = last ? TAKE_MARK[last.kind] : 'dragon'
    return (
      <span className="relative flex items-center">
        {last ? (
          <span
            {...tipOn(said(last, takeName(last), teams))}
            data-tone={last.dragon ? DRAGON_TONE[last.dragon] : TONE[mark]}
            className={cn(RING, 'size-8', TEXT[sides[last.who]])}
          >
            <Glyph name={mark} className="size-5 text-tone" />
          </span>
        ) : (
          <Glyph name="dragon" className="size-4 @min-[24rem]:size-5" />
        )}
        {dragons && (
          <span
            {...tipOn(
              `Dragons: ${teams.team} ${count(StepWho.team)}, ${teams.opponent} ${count(StepWho.opponent)}`,
            )}
            className="absolute left-full ml-1 flex gap-1 rounded-xs bg-background/85 px-1 font-label text-mark font-bold tabular-nums"
          >
            <span className={TEXT[sides.team]}>{count(StepWho.team)}</span>
            <span className={TEXT[sides.opponent]}>{count(StepWho.opponent)}</span>
          </span>
        )}
      </span>
    )
  }
  return (m: Landmark) => {
    if (m.side) return ruin(m)
    if (!objectives) return undefined
    return m.kind === 'scuttle' ? scuttle(m) : pit(m)
  }
}

type GroundProps = {
  one: OneGameOut
  tracks: Track[]
  t: number
  teams: Teams
  on: (layer: string) => boolean
}

export function Ground({ one, tracks, t, teams, on }: GroundProps) {
  const sides = sidesOf(one)
  const kills = on('kills')
    ? one.fights.map((k) => ({
        ...k,
        look: TEXT[sides[k.who === StepWho.team ? StepWho.opponent : StepWho.team]],
        name: `${clock(k.t)}: ${killText(k)}`,
      }))
    : []
  const wards = on('wards') ? one.wards.filter((w) => w.t <= t && t - w.t < WARD_SHOWN) : []
  return (
    <>
      <Landmarks mark={stateOf({ one, tracks, t, teams, objectives: on('objectives') })} />
      {wards.map((w, i) => (
        <span
          key={`${w.t}${w.who}${i}`}
          aria-hidden
          {...tipOn(`Control ward, ${teams[w.who]}, placed ${clock(w.t)}`)}
          className={cn('absolute -translate-1/2', TEXT[sides[w.who]])}
          style={{ ...at(w), opacity: Math.min(1, (WARD_SHOWN - (t - w.t)) / WARD_FADE) }}
        >
          <Glyph name="ward" className="size-4" />
        </span>
      ))}
      <KillMarks kills={kills} t={t} flash={FLASH} hide={on(ALL_KILLS) ? undefined : KILL_SHOWN} />
      {on('objectives') &&
        flashes(one, tracks, t, teams).map((f) => (
          <span
            key={f.key}
            aria-hidden
            {...tipOn(f.name)}
            data-tone={TONE[f.mark]}
            className={cn('absolute -translate-1/2', TEXT[sides[f.who]])}
            style={at(f)}
          >
            <span className={cn(RING, 'size-8 motion-safe:animate-pulse')}>
              <Glyph name={f.mark} className="size-5 text-tone" />
            </span>
          </span>
        ))}
    </>
  )
}

export function ReplayLegend({ one, on }: { one: OneGameOut; on: (layer: string) => boolean }) {
  const has = (kind: TakeKind) => one.takes.some((x) => x.kind === kind)
  const items = [
    has(TakeKind.tower) && ['Broken', <Glyph key="m" name="rubble" className="size-4" />],
    on('objectives') &&
      has(TakeKind.dragon) && [
        'Just taken',
        <Glyph key="m" name="dragon" className="size-4 rounded-full ring-2 ring-current" />,
      ],
    on('objectives') &&
      one.minor.some((x) => x.kind === MinorKind.scuttle) && [
        'Crab taken',
        <span key="m" className={DIAMOND} />,
      ],
    on('kills') && one.fights.length > 0 && ['Kill', <Skull key="m" className="size-4" />],
    on('wards') &&
      one.wards.length > 0 && ['Control ward', <Glyph key="m" name="ward" className="size-4" />],
  ].filter((item) => !!item)
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground"
    >
      {items.map(([label, mark]) => (
        <li key={label as string} className="flex items-center gap-1.5">
          {mark}
          {label}
        </li>
      ))}
    </ul>
  )
}
