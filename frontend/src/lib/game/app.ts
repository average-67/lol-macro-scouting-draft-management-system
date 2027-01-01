import { Gamepad2 } from 'lucide-react'

export const APP = {
  name: 'Lookout',
  letter: 'l',
  capitals: /^(lec|lck|lpl|lcs|lcp|cblol|ljl|vcs|pcs|lla|msi|ewc|ccs|lco|tcl|lcl|na|emea|ldl|gcs)$/,
  unit: 'games',
  unitIcon: Gamepad2,
  cases: 'games',
  resultsOnly: 'Results and drafts only',
  noDetail: 'gold, items or wards',
  rival: 'lyon',
  tagline: 'League of Legends scouting for esports coaches.',
  darkPage: { paper: '#0b0b0d', text: '#a3aab4', line: '#3a3f48' },
  sibling: {
    name: 'Vantage',
    label: 'Vantage, for VALORANT',
    about:
      'Vantage is our scouting tool for VALORANT coaches: Operator holds, utility, buys and map bans of a team, each with the games behind it.',
    letter: 'v',
    site: 'https://vantage67.up.railway.app',
    repo: 'https://github.com/average-67/vantage',
  },
} as const
