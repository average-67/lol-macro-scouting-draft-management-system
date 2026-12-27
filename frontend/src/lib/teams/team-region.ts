import type { Place } from './team-info'

export const REGIONS = ['Americas', 'EMEA', 'Korea', 'China', 'Pacific'] as const
export type Region = (typeof REGIONS)[number]

export const TOP_LEAGUES = ['LCK', 'LPL', 'LEC', 'LCS', 'CBLOL', 'LCP'] as const

const LEAGUES: Record<Region, string[]> = {
  Americas: ['LCS', 'CBLOL', 'LTA North', 'LTA South', 'NACL', 'LRN', 'LRS', 'Circuito Desafiante'],
  EMEA: [
    'LEC',
    'EMEA Masters',
    'Esports Balkan League',
    'Hellenic Legends League',
    'Hitpoint Masters',
    'La Ligue Française',
    'LES',
    'Liga Portuguesa',
    'LoL Italian Tournament',
    'NLC',
    'Prime League',
    'Rift Legends',
    'Road of Legends',
    'SuperLiga',
    'TCL',
  ],
  Korea: ['LCK', 'KeSPA Cup', 'KeSPA Cup 2025'],
  China: ['LPL', 'DCGI'],
  Pacific: ['LCP', 'LCP P&R', 'LJL'],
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
  REGIONS.find((r) => LEAGUES[r].includes(league)) ?? OF[region ?? '']
