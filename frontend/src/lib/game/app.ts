export const APP = {
  name: 'Lookout',
  letter: 'l',
  /** Words of an event's name written in capitals. */
  capitals: /^(lec|lck|lpl|lcs|lcp|cblol|ljl|vcs|pcs|lla|msi|ewc|ccs|lco|tcl|lcl|na|emea|ldl|gcs)$/,
  /** What one played game is called. */
  unit: 'games',
  tagline: 'League of Legends scouting for esports coaches.',
  sibling: {
    name: 'Vantage',
    label: 'Vantage, for VALORANT',
    about:
      'Vantage is our scouting tool for VALORANT coaches: Operator holds, utility, buys and map bans of a team, each with the games behind it.',
    letter: 'v',
    repo: 'https://github.com/average-67/val-tactical-scouting-utility-placement-operator-profiler',
  },
} as const
