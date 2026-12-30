import { Gamepad2 } from 'lucide-react'

export const APP = {
  name: 'Lookout',
  letter: 'l',
  /** Words of an event's name written in capitals. */
  capitals: /^(lec|lck|lpl|lcs|lcp|cblol|ljl|vcs|pcs|lla|msi|ewc|ccs|lco|tcl|lcl|na|emea|ldl|gcs)$/,
  /** What one played game is called. */
  unit: 'games',
  unitIcon: Gamepad2,
  cases: 'games',
  /** A team whose games came without detail. */
  resultsOnly: 'Results and drafts only',
  noDetail: 'gold, items or wards',
  /** The opponent Cloud9 met most: the pair the app opens on. */
  rival: 'lyon',
  tagline: 'League of Legends scouting for esports coaches.',
  darkPage: { paper: '#0b0b0d', text: '#a3aab4', line: '#3a3f48' },
  sibling: {
    name: 'Vantage',
    label: 'Vantage, for VALORANT',
    about:
      'Vantage is our scouting tool for VALORANT coaches: Operator holds, utility, buys and map bans of a team, each with the games behind it.',
    letter: 'v',
    repo: 'https://github.com/average-67/vantage',
  },
} as const
