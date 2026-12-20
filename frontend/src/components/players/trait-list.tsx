import type { Trait, TraitKey } from '@/api/generated'
import { AccuracyKind } from '@/api/generated'
import { Measure } from '@/components/shared/count'
import { Holds } from '@/components/shared/holds'
import { greyClass } from '@/lib/stats/count'
import { cn } from '@/lib/utils'

type Look = { label: string; unit: string; digits: number; scale?: number; signed?: boolean }

const LOOK: Record<TraitKey, Look> = {
  vision_per_min: { label: 'Vision score', unit: 'per min', digits: 2 },
  wards_cleared_per_min: { label: 'Wards cleared', unit: 'per min', digits: 2 },
  damage_share: { label: 'Share of team damage', unit: '%', digits: 0, scale: 100 },
  cs_per_min_15: { label: 'Creeps at 15:00', unit: 'per min', digits: 1 },
  cs_diff_10: { label: 'Creeps vs lane opponent, 10:00', unit: '', digits: 1, signed: true },
  cs_diff_15: { label: 'Creeps vs lane opponent, 15:00', unit: '', digits: 1, signed: true },
  cs_diff_20: { label: 'Creeps vs lane opponent, 20:00', unit: '', digits: 1, signed: true },
  xp_diff_10: { label: 'Experience vs lane opponent, 10:00', unit: '', digits: 0, signed: true },
  xp_diff_15: { label: 'Experience vs lane opponent, 15:00', unit: '', digits: 0, signed: true },
  xp_diff_20: { label: 'Experience vs lane opponent, 20:00', unit: '', digits: 0, signed: true },
  gold_diff_10: { label: 'Gold vs lane opponent, 10:00', unit: '', digits: 0, signed: true },
  gold_diff_15: { label: 'Gold vs lane opponent, 15:00', unit: '', digits: 0, signed: true },
  gold_diff_20: { label: 'Gold vs lane opponent, 20:00', unit: '', digits: 0, signed: true },
}

const shown = (v: number, l: Look) => {
  const n = v * (l.scale ?? 1)
  return l.signed && n > 0 ? `+${n.toFixed(l.digits)}` : n.toFixed(l.digits)
}

/** Top or bottom three of the role: the only ranks the traits test covers. */
const atEdge = (t: Trait) => t.rank <= 3 || t.rank > t.ranked - 3

/** One player's measures: his value, the role's league mean, his rank in the role; `Holds` where the test applies. */
export function TraitList({ traits }: { traits: Trait[] }) {
  return (
    <ul aria-label="Traits" className="grid gap-3">
      {traits.map((t) => {
        const l = LOOK[t.trait]
        return (
          <li key={t.trait} className={cn('grid gap-0.5', greyClass(t.played))}>
            <span className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>{l.label}</span>
              {t.ranked >= 8 && atEdge(t) && <Holds kind={AccuracyKind[`trait_${t.trait}`]} />}
            </span>
            <Measure
              value={t.value * (l.scale ?? 1)}
              unit={l.unit}
              games={t.played}
              digits={l.digits}
            />
            <span className="text-caption text-muted-foreground">
              Role mean {shown(t.league, l)} {l.unit}; rank {t.rank} of {t.ranked} in the role
            </span>
          </li>
        )
      })}
    </ul>
  )
}
