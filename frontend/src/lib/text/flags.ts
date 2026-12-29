import type { AccuracyKind, AccuracyRow, Flag, Player, Trait } from '@/api/generated'
import { percentOf, percentText } from '@/lib/stats/shapes'

const MEASURE: Partial<Record<AccuracyKind, { label: string; unit: string; digits?: number }>> = {
  gd15: { label: 'Gold lead at 15:00', unit: 'gold', digits: 0 },
  vision: { label: 'Vision score a minute', unit: '' },
  wards_cleared: { label: 'Wards cleared a minute', unit: '', digits: 2 },
  trait_vision_per_min: { label: 'Vision score a minute', unit: '', digits: 2 },
  trait_wards_cleared_per_min: { label: 'Wards cleared a minute', unit: '', digits: 2 },
  trait_damage_share: { label: 'Share of team damage', unit: '%', digits: 0 },
  trait_cs_per_min_15: { label: 'Creeps a minute to 15:00', unit: '' },
  trait_cs_diff_10: { label: 'Creeps lead at 10:00', unit: 'creeps', digits: 0 },
  trait_cs_diff_15: { label: 'Creeps lead at 15:00', unit: 'creeps', digits: 0 },
  trait_cs_diff_20: { label: 'Creeps lead at 20:00', unit: 'creeps', digits: 0 },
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
export function flagLabel(f: Flag) {
  const red = f.league && percentOf(f) < percentOf(f.league) ? 'Plays red less often' : 'Plays red'
  const text =
    f.kind === 'after_win_red' ? `${red} after a win` : (MEASURE[f.kind]?.label ?? f.kind)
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

const isLead = (kind: AccuracyKind) => kind === 'gd15' || kind.includes('_diff_')

export function flagValue(f: Flag) {
  const m = flagMeasure(f)
  if (!m) return percentText(f)
  const text = m.value.toLocaleString('en-US', {
    minimumFractionDigits: m.digits,
    signDisplay: isLead(f.kind) ? 'exceptZero' : 'auto',
  })
  return `${text}${m.unit === '%' ? '%' : ''}`
}

export function flagLeague(f: Flag) {
  const m = flagMeasure(f)
  const own = m ? m.value : percentOf(f)
  const league = m ? m.league : f.league && String(percentOf(f.league))
  if (!league || isLead(f.kind)) return undefined
  return !m || m.unit === '%'
    ? { text: `${league}%`, versus: { own, league: Number(league), percent: true } }
    : { text: league, versus: { own: Number(f.value), league: Number(f.league_value) } }
}

export function flagGap(f: Flag) {
  const m = flagMeasure(f)
  if (!m) return f.league ? Math.abs(percentOf(f) - percentOf(f.league)) / 100 : 0
  return m.league === undefined || Number(m.league) === m.value
    ? 0
    : Math.abs(Number(f.value) / Number(f.league_value) - 1)
}

export const isEarly = (f: Flag) => /^trait_(cs|xp|gold)_/.test(f.kind)

export type PlayerCall = { flag: Flag; player?: Player; trait?: Trait }

const fromEdge = ({ trait }: PlayerCall) =>
  trait ? Math.min(trait.rank - 1, trait.ranked - trait.rank) : Infinity

export function playerCalls(flags: Flag[], players: Player[]): PlayerCall[] {
  const best = new Map<string, PlayerCall>()
  for (const flag of flags) {
    if (!flag.subject) continue
    const player = players.find((p) => p.name === flag.subject)
    const call = { flag, player, trait: player?.traits?.find((t) => t.kind === flag.kind) }
    const had = best.get(flag.subject)
    if (!had || fromEdge(call) <= fromEdge(had)) best.set(flag.subject, call)
  }
  return [...best.values()].sort((a, b) => fromEdge(a) - fromEdge(b))
}
