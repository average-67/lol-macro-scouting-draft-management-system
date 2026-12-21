import type { AccuracyKind, AccuracyRow, Flag, Repeat } from '@/api/generated'

const MEASURE: Partial<Record<AccuracyKind, { label: string; unit: string; digits?: number }>> = {
  gd15: { label: 'Gold lead at 15:00', unit: 'gold', digits: 0 },
  vision: { label: 'Vision score per minute', unit: 'per minute' },
  wards_cleared: { label: 'Wards cleared per minute', unit: 'per minute' },
  trait_vision_per_min: { label: 'Vision score per minute', unit: 'per minute' },
  trait_wards_cleared_per_min: { label: 'Wards cleared per minute', unit: 'per minute' },
  trait_damage_share: { label: 'Share of team damage', unit: '%', digits: 0 },
  trait_cs_per_min_15: { label: 'Creep score per minute to 15:00', unit: 'per minute' },
  trait_cs_diff_10: { label: 'Creep score lead at 10:00', unit: 'creeps', digits: 0 },
  trait_cs_diff_15: { label: 'Creep score lead at 15:00', unit: 'creeps', digits: 0 },
  trait_cs_diff_20: { label: 'Creep score lead at 20:00', unit: 'creeps', digits: 0 },
  trait_xp_diff_10: { label: 'Experience lead at 10:00', unit: 'xp', digits: 0 },
  trait_xp_diff_15: { label: 'Experience lead at 15:00', unit: 'xp', digits: 0 },
  trait_xp_diff_20: { label: 'Experience lead at 20:00', unit: 'xp', digits: 0 },
  trait_gold_diff_10: { label: 'Gold lead at 10:00', unit: 'gold', digits: 0 },
  trait_gold_diff_15: { label: 'Gold lead at 15:00', unit: 'gold', digits: 0 },
  trait_gold_diff_20: { label: 'Gold lead at 20:00', unit: 'gold', digits: 0 },
}

/** The flags whose test held up on unseen games: the one rule behind Start's and the report's "Calls that held up". */
export const heldFlags = (flags: Flag[] | undefined, rows: AccuracyRow[] | undefined) =>
  (flags ?? []).filter((f) => rows?.find((r) => r.kind === f.kind)?.result === 'holds_up')

/** What a flag says, in words: "Plays red after a win", or the measure's name, with the player when there is one. */
export function flagLabel(f: Pick<Flag, 'kind' | 'subject'>) {
  const text =
    f.kind === 'after_win_red' ? 'Plays red after a win' : (MEASURE[f.kind]?.label ?? f.kind)
  return f.subject ? `${f.subject}: ${text}` : text
}

/** A measure flag's value and the league's, in its own unit (shares are stored 0..1). Undefined for a count flag. */
export function flagMeasure(f: Flag) {
  const m = MEASURE[f.kind]
  if (!m || f.value === null) return undefined
  const k = m.unit === '%' ? 100 : 1
  const show = (v: number) => (v * k).toFixed(m.digits ?? 1).replace(/^-(0\.?0*)$/, '$1')
  return {
    value: Number(show(f.value)),
    league: f.league_value === null ? undefined : show(f.league_value),
    unit: m.unit,
    digits: m.digits ?? 1,
  }
}

const REPEAT_VERB: Record<Repeat['kind'], string> = {
  pick: 'Picks',
  ban: 'Bans',
  first_pick: 'First-picks',
}

export const repeatLabel = (r: Pick<Repeat, 'kind' | 'champion'>) =>
  `${REPEAT_VERB[r.kind]} ${r.champion}`
