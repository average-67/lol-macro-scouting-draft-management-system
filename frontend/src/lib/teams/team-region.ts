import type { Place } from './team-info'

export const REGIONS = ['Americas', 'EMEA', 'Korea', 'China', 'Pacific'] as const
export type Region = (typeof REGIONS)[number]

const HOME: Record<string, Region> = {
  LCS: 'Americas',
  CBLOL: 'Americas',
  'LTA North': 'Americas',
  'LTA South': 'Americas',
  LEC: 'EMEA',
  LCK: 'Korea',
  LPL: 'China',
  LCP: 'Pacific',
}
const OF: Record<string, Region> = {
  'North America': 'Americas',
  Brazil: 'Americas',
  'Latin America': 'Americas',
  Europe: 'EMEA',
  'Middle East': 'EMEA',
  Korea: 'Korea',
  China: 'China',
  Japan: 'Pacific',
  'Southeast Asia': 'Pacific',
  'Asia-Pacific': 'Pacific',
  Oceania: 'Pacific',
}

export const regionOf = (league: string, { region }: Place): Region | undefined =>
  HOME[league] ?? OF[region ?? '']
