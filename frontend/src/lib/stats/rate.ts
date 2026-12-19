import type { Rate, Unit } from '@/api/generated'

export const percent = (rate: Rate) => Math.round((100 * rate.x) / rate.n)

/** A rate that may carry a verdict: published, with enough chances (the API marks n < 8 as thin). */
export const solid = (rate: Rate | null | undefined): rate is Rate =>
  !!rate && rate.n > 0 && !rate.thin

/** A team-level number worth a headline: published, 10+ chances and at least 30%. Below it a finding may hold league-wide but not say much about this team. */
export const confident = (rate: Rate | null | undefined): rate is Rate =>
  solid(rate) && rate.n >= 10 && rate.x / rate.n >= 0.3

const UNIT_LABELS: Record<Unit, string> = {
  games: 'games',
  teamgames: 'team games',
  playergames: 'player games',
  bans: 'bans',
  meetings: 'meetings',
  series: 'series',
  teams: 'teams',
  players: 'players',
  times: 'times',
  steps: 'steps',
  names: 'names',
  objectives: 'objectives',
  dragons: 'dragons',
  barons: 'barons',
  heralds: 'heralds',
  takes: 'takes',
  souls: 'souls',
  picks: 'picks',
  chances: 'games when open',
  drops: 'drops',
  wards: 'wards',
  snapshots: 'snapshots',
}

export const unitLabel = (unit: string) => UNIT_LABELS[unit as Unit] ?? unit
