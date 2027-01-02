import type {
  EconomyOut,
  LadderStep,
  ObjectivesOut,
  Share,
  SheetOut,
  WonWhen,
} from '@/api/generated'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Key } from '@/lib/report/key'
import { rankOf, solid } from '@/lib/stats/shapes'
import { clock } from '@/lib/text/format'

export type PlanKey = Key & {
  champion?: string
  then?: string
  mark?: GlyphName
  ladder?: LadderStep[]
}

type Take = { name: GlyphName; rate: Share; clock_s?: number | null }

const takesOf = (o?: ObjectivesOut): Take[] =>
  o
    ? [
        ...o.first_takes.flatMap(({ first, took, clock_s }) =>
          first === 'tower' || first === 'blood' ? [] : [{ name: first, rate: took, clock_s }],
        ),
        { name: 'turret' as const, rate: o.first_turret.took, clock_s: o.first_turret.clock_s },
      ]
        .filter((t) => solid(t.rate))
        .toSorted((a, b) => rankOf(b.rate) - rankOf(a.rate))
    : []

function championKey(s: Pick<SheetOut, 'players'>): PlanKey[] {
  const most = s.players
    .flatMap((p) => p.champions.map((c) => ({ player: p.name, all: p.champions, ...c })))
    .filter((c) => solid(c.games) && c.games.count > 1)
    .toSorted((a, b) => rankOf(b.games) - rankOf(a.games))[0]
  if (!most) return []
  const then = most.all
    .filter((c) => c.champion !== most.champion && c.games.count > 1)
    .toSorted((a, b) => b.games.count - a.games.count)[0]
  return [
    {
      k: 'key:champion',
      verb: 'Ban',
      title: most.champion,
      counts: `${most.player} plays it`,
      why: `The champion ${most.player} plays most: ban it, or pick it first.`,
      share: most.games,
      unit: 'games',
      champion: most.champion,
      ...(then && {
        then: then.champion,
        next: { note: 'Then expect', title: then.champion, share: then.games },
      }),
    },
  ]
}

function goldKey(e: EconomyOut | undefined): PlanKey[] {
  const won = (when: WonWhen) => e?.won_when.find((w) => w.when === when)?.won
  const [behind, ahead] = [won('behind_15'), won('ahead_15')]
  if (!solid(behind) || !solid(ahead) || rankOf(behind) >= rankOf(ahead)) return []
  return [
    {
      k: 'key:gold',
      verb: 'Lead',
      title: 'Gold at 15:00',
      counts: 'They win when behind',
      why: 'Games they win when behind in gold at 15:00. Play for early leads.',
      share: behind,
      unit: 'games',
      mark: 'gold',
      ladder: e?.ladder,
      next: { note: 'When ahead', title: 'They win', share: ahead },
    },
  ]
}

const objectiveKey = (best?: Take): PlanKey[] =>
  best && rankOf(best.rate) > 50
    ? [
        {
          k: 'key:objective',
          verb: 'Contest',
          title: `First ${best.name}`,
          counts: 'They take it',
          why: 'Of the first objectives, the one they take most.',
          share: best.rate,
          unit: 'games',
          mark: best.name,
          ...(best.clock_s && { next: { note: 'Be there by', title: clock(best.clock_s) } }),
        },
      ]
    : []

type Found = { objectives?: ObjectivesOut; economy?: EconomyOut }

export const planKeys = (
  s: Pick<SheetOut, 'players'>,
  { objectives, economy }: Found,
): PlanKey[] => [...championKey(s), ...goldKey(economy), ...objectiveKey(takesOf(objectives)[0])]
