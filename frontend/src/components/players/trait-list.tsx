import type { Trait, TraitKey } from '@/api/generated'
import { Measure } from '@/components/shared/count'
import { Holds } from '@/components/shared/holds'
import { greyClass, isSmall } from '@/lib/stats/count'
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
  const text = (v * (l.scale ?? 1)).toFixed(l.digits)
  if (/^-0\.?0*$/.test(text)) return text.slice(1) // a lead that rounds to zero has no sign
  return l.signed && !text.startsWith('-') && Number(text) > 0 ? `+${text}` : text
}

/** Top or bottom three of the role: the only ranks the traits test covers. */
const atEdge = (t: Trait) => t.rank <= 3 || t.rank > t.ranked - 3

const GROUPS: { name: string; keys: (t: TraitKey) => boolean }[] = [
  { name: 'Lane', keys: (k) => /^(cs|xp|gold)_/.test(k) },
  { name: 'Vision', keys: (k) => k.startsWith('vision') || k.startsWith('wards') },
  { name: 'Damage', keys: (k) => k === 'damage_share' },
]

/** Place on the role line, 0 = lowest in the role, 100 = highest. */
export const rankPos = (t: Pick<Trait, 'rank' | 'ranked'>) =>
  t.ranked > 1 ? (100 * (t.ranked - t.rank)) / (t.ranked - 1) : 50

function Strip({ t }: { t: Trait }) {
  const l = LOOK[t.trait]
  const small = isSmall(t.played)
  return (
    <li className={cn('grid gap-1', greyClass(t.played))}>
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span>{l.label}</span>
        {t.ranked >= 8 && atEdge(t) && <Holds kind={t.kind} />}
      </span>
      <span
        role="img"
        aria-label={`Rank ${t.rank} of ${t.ranked} in the role`}
        className="relative my-1 block h-0.5 rounded-full bg-track"
      >
        <span aria-hidden className="absolute -inset-y-1 left-1/2 w-0.5 bg-foreground" />
        <span
          aria-hidden
          className={cn(
            'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full',
            small ? 'bg-faint' : 'bg-primary',
          )}
          style={{ left: `${rankPos(t)}%` }}
        />
      </span>
      <Measure value={t.value * (l.scale ?? 1)} unit={l.unit} games={t.played} digits={l.digits} />
      <span className="text-caption text-muted-foreground">
        Role mean {shown(t.league, l)}
        {l.unit && ` ${l.unit}`}; rank {t.rank} of {t.ranked} in the role
      </span>
    </li>
  )
}

/** One player's measures as rank strips by group: a dot on the role's line (left lowest, right highest), the tick marks the middle of the role; `Holds` where the test applies. */
export function TraitList({ traits }: { traits: Trait[] }) {
  return (
    <div aria-label="Traits" className="grid gap-4">
      {GROUPS.map((g) => {
        const rows = traits.filter((t) => g.keys(t.trait))
        return (
          rows.length > 0 && (
            <section key={g.name} aria-label={g.name} className="grid gap-2">
              <h4 className="text-label text-faint">{g.name}</h4>
              <ul className="grid gap-3">
                {rows.map((t) => (
                  <Strip key={t.trait} t={t} />
                ))}
              </ul>
            </section>
          )
        )
      })}
    </div>
  )
}
