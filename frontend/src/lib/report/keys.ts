import type { EconomyOut, ObjectivesOut, Share, SheetOut, WonWhen } from '@/api/generated'
import type { GlyphName } from '@/lib/game/glyphs'
import type { Key } from '@/lib/report/key'
import { rankOf, shareText, solid } from '@/lib/stats/shapes'
import { clock } from '@/lib/text/format'

export type PlanKey = Key & { champion?: string; mark?: GlyphName }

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
    .flatMap((p) => p.champions.map((c) => ({ player: p.name, ...c })))
    .filter((c) => solid(c.games) && c.games.count > 1)
    .toSorted((a, b) => rankOf(b.games) - rankOf(a.games))[0]
  if (!most) return []
  return [
    {
      k: 'key:champion',
      title: `Take ${most.champion} from ${most.player}`,
      why: `The champion ${most.player} plays most.`,
      plan: 'Ban it, or pick it first.',
      share: most.games,
      unit: 'games',
      champion: most.champion,
    },
  ]
}

function goldKey(e: EconomyOut | undefined, softest?: Take): PlanKey[] {
  const won = (when: WonWhen) => e?.won_when.find((w) => w.when === when)?.won
  const [behind, ahead] = [won('behind_15'), won('ahead_15')]
  if (!solid(behind) || !solid(ahead) || rankOf(behind) >= rankOf(ahead)) return []
  return [
    {
      k: 'key:gold',
      title: 'Lead in gold at 15:00',
      why: `Games they win when behind at 15:00. When ahead: ${shareText(ahead, 'games')}.`,
      plan: softest
        ? `Start with the first ${softest.name}: they take it in ${shareText(softest.rate, 'games')}.`
        : 'Play for early leads.',
      share: behind,
      unit: 'games',
      mark: 'gold',
    },
  ]
}

const objectiveKey = (best?: Take): PlanKey[] =>
  best && rankOf(best.rate) > 50
    ? [
        {
          k: 'key:objective',
          title: `Do not give them the first ${best.name}`,
          why: 'Of the first objectives, the one they take most.',
          plan: best.clock_s
            ? `Be there before ${clock(best.clock_s)}, their usual time.`
            : 'Be there first.',
          share: best.rate,
          unit: 'games',
          mark: best.name,
        },
      ]
    : []

type Found = { objectives?: ObjectivesOut; economy?: EconomyOut }

export function planKeys(s: Pick<SheetOut, 'players'>, { objectives, economy }: Found): PlanKey[] {
  const takes = takesOf(objectives)
  const softest = takes.length > 1 ? takes.at(-1) : undefined
  return [...championKey(s), ...goldKey(economy, softest), ...objectiveKey(takes[0])]
}
