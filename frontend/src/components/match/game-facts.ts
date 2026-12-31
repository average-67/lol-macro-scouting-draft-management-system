import { type OneGameOut, StepWho, type Take, TakeKind } from '@/api/generated'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Tone } from '@/lib/game/tones'
import type { Landmark, RiftSide } from '@/lib/map/rift'
import { capitalise, clock } from '@/lib/text/format'

export const TAKE_MARK: Record<TakeKind, GlyphName> = {
  dragon: 'dragon',
  grubs: 'grubs',
  herald: 'herald',
  baron: 'baron',
  atakhan: 'baron',
  tower: 'turret',
  inhibitor: 'inhibitor',
}

export const DRAGON_TONE: Record<NonNullable<Take['dragon']>, Tone> = {
  infernal: 'orange',
  mountain: 'gold',
  ocean: 'blue',
  cloud: 'cyan',
  hextech: 'violet',
  chemtech: 'green',
  elder: 'pink',
}

export function takeName({ kind, dragon, lane }: Take) {
  if (kind === TakeKind.dragon) return dragon ? `${capitalise(dragon)} dragon` : 'Dragon'
  if (kind === TakeKind.grubs) return 'Grub'
  if (kind === TakeKind.tower) return `${capitalise(lane ?? 'base')} turret`
  if (kind === TakeKind.inhibitor) return `${capitalise(lane ?? 'one')} inhibitor`
  return capitalise(kind)
}

export const sidesOf = ({ side }: Pick<OneGameOut, 'side'>): Record<StepWho, RiftSide> => ({
  team: side,
  opponent: side === 'blue' ? 'red' : 'blue',
})

export const goldText = (gold: number) =>
  `${gold > 0 ? '+' : gold < 0 ? '−' : ''}${(Math.abs(gold) / 1000).toFixed(1)}k`

export type TakeGroup = { who: StepWho; from: number; to: number; takes: Take[] }

export function groupTakes(takes: Take[], within: number): TakeGroup[] {
  const groups: TakeGroup[] = []
  for (const take of takes) {
    const open = groups.findLast((g) => g.who === take.who)
    if (open && take.t - open.to <= within) {
      open.takes.push(take)
      open.to = take.t
    } else groups.push({ who: take.who, from: take.t, to: take.t, takes: [take] })
  }
  return groups
}

const BACK_AFTER = 300

export function isDown(mark: Landmark, takes: Take[], sides: Record<StepWho, RiftSide>, t: number) {
  if (!mark.id || !mark.side) return false
  const against = takes.filter((x) => x.t <= t && sides[x.who] !== mark.side)
  if (mark.kind === 'inhibitor')
    return against.some((x) => x.kind === mark.kind && x.lane === mark.id && t - x.t < BACK_AFTER)
  const lane = mark.id.slice(0, -1)
  const fallen = against.filter((x) => x.kind === TakeKind.tower && x.lane === lane).length
  return fallen >= Number(mark.id.slice(-1))
}

export const TALLY: readonly (readonly [string, GlyphName, readonly TakeKind[]])[] = [
  ['Turrets', 'turret', [TakeKind.tower]],
  ['Dragons', 'dragon', [TakeKind.dragon]],
  ['Grubs', 'grubs', [TakeKind.grubs]],
  ['Heralds', 'herald', [TakeKind.herald]],
  ['Barons', 'baron', [TakeKind.baron]],
]

export function deathsOf(one: OneGameOut, who: StepWho, name: string, steps: { t: number }[]) {
  return one.fights
    .filter((k) => k.who !== who && k.victim === name)
    .map((k) => [k.t, steps.find((s) => s.t > k.t)?.t ?? Infinity] as const)
}

export type GameEvent = { key: string; t: number; who: StepWho; mark: GlyphName; text: string }

export const eventsOf = (one: OneGameOut): GameEvent[] =>
  [
    ...one.fights.map((k, i) => ({
      key: `kill${i}`,
      t: k.t,
      who: k.who,
      mark: 'sword' as GlyphName,
      text: k.killer ? `${k.killer} killed ${k.victim}` : `${k.victim} died`,
    })),
    ...one.takes.map((x, i) => ({
      key: `take${i}`,
      t: x.t,
      who: x.who,
      mark: TAKE_MARK[x.kind],
      text: takeName(x),
    })),
  ].sort((a, b) => a.t - b.t)

export const timedNames = (takes: Take[]) => takes.map((x) => `${takeName(x)} at ${clock(x.t)}`)
