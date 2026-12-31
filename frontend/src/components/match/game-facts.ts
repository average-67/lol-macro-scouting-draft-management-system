import { type Kill, type OneGameOut, StepWho, type Take, TakeKind } from '@/api/generated'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Tone } from '@/lib/game/tones'
import { type Landmark, type RiftSide, STRUCTURES } from '@/lib/map/rift'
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

export function brokenBy(
  mark: Landmark,
  one: Pick<OneGameOut, 'takes' | 'side' | 'won' | 'length_s'>,
  t: number,
): { t: number; who: StepWho; name: string | null } | undefined {
  if (!mark.side) return undefined
  const sides = sidesOf(one)
  const against = one.takes.filter((x) => x.t <= t && sides[x.who] !== mark.side)
  if (mark.kind === 'inhibitor')
    return against.findLast(
      (x) => x.kind === mark.kind && x.lane === mark.id && t - x.t < BACK_AFTER,
    )
  if (mark.kind === 'nexus') {
    const loser = one.won ? StepWho.opponent : StepWho.team
    if (t < one.length_s || sides[loser] !== mark.side) return undefined
    return { t: one.length_s, who: one.won ? StepWho.team : StepWho.opponent, name: null }
  }
  const towers = against.filter((x) => x.kind === TakeKind.tower)
  if (mark.id)
    return towers.filter((x) => x.lane === mark.id!.slice(0, -1))[Number(mark.id.slice(-1)) - 1]
  const last = STRUCTURES.filter((m) => m.kind === 'turret' && m.side === mark.side && !m.id)
  return towers.filter((x) => x.lane === null)[last.findIndex((m) => m.u === mark.u)]
}

export const TALLY: readonly (readonly [string, GlyphName, readonly TakeKind[]])[] = [
  ['Turrets', 'turret', [TakeKind.tower]],
  ['Dragons', 'dragon', [TakeKind.dragon]],
  ['Grubs', 'grubs', [TakeKind.grubs]],
  ['Heralds', 'herald', [TakeKind.herald]],
  ['Barons', 'baron', [TakeKind.baron]],
]

export const killText = ({ killer, victim }: Pick<Kill, 'killer' | 'victim'>) =>
  killer ? `${killer} killed ${victim}` : `${victim} died`

const deathsBy = (one: OneGameOut, who: StepWho, name: string) =>
  one.fights.filter((k) => k.who !== who && k.victim === name)

export function deathsOf(one: OneGameOut, who: StepWho, name: string, steps: { t: number }[]) {
  return deathsBy(one, who, name).map(
    (k) =>
      [
        k.t,
        k.back_s === null ? (steps.find((s) => s.t > k.t)?.t ?? Infinity) : k.t + k.back_s,
      ] as const,
  )
}

export function playerAt(one: OneGameOut, who: StepWho, name: string, t: number) {
  const past = one.fights.filter((k) => k.t <= t)
  const own = past.filter((k) => k.who === who)
  const mine = <E extends { who: StepWho; name: string; t: number }>(events: E[]) =>
    events.filter((e) => e.t <= t && e.who === who && e.name === name)
  const died = deathsBy(one, who, name).findLast((k) => k.t <= t)
  const back = died && died.back_s !== null ? died.t + died.back_s - t : undefined
  return {
    kills: own.filter((k) => k.killer === name).length,
    deaths: past.filter((k) => k.who !== who && k.victim === name).length,
    assists: own.filter((k) => k.assists.includes(name)).length,
    level: mine(one.levels).at(-1)?.level ?? 1,
    items: mine(one.items),
    back: back !== undefined && back > 0 ? Math.ceil(back) : undefined,
  }
}

export const timedNames = (takes: Take[]) => takes.map((x) => `${takeName(x)} at ${clock(x.t)}`)
