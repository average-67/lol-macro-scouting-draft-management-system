import type { AccuracyKind, HistoryKind } from '@/api/generated'

/** One test in plain words: what was called, when it counts, on what, and the guess to beat. */
export type Test = {
  name: string
  right: string
  on?: string
  guess?: string
  note?: string
  family?: 'player' | 'team'
}

/** The games behind the tests. Round numbers: the count of each test comes with its row. */
export const GAMES = [
  {
    title: 'Results and drafts',
    size: 'About 12,000 games',
    text: 'LCK, LPL, LEC, LCS, LTA, Worlds, MSI and the leagues below them. We chose two settings of the ban and pick lists on 2026 games, so their numbers may be a little high.',
  },
  {
    title: 'Gold, wards, items and levels',
    size: 'About 1,700 games',
    text: 'LCK, LEC, LCS and LTA. The data has this detail for no other league.',
  },
]

const SAME_RECORD = 'teams that win about as often'
const TOP_LEAGUES = 'In the six top leagues alone it was about as good as the guess.'
const RECENT_MIX = "the favourites of the league and of the team's last ten games"

/** Tests that ask the same question of many numbers share one row. */
export const FAMILIES: Record<NonNullable<Test['family']>, Test> = {
  player: {
    name: 'Player numbers',
    right: 'Held when a player above or below their role at one event was so again at the next.',
    on: "pairs of a player's events",
    guess: 'an average player in the role',
  },
  team: {
    name: 'Team numbers',
    right: 'Held when a team above or below the league in earlier games stayed so in later ones.',
    on: 'games of one team',
    guess: SAME_RECORD,
  },
}

const player = (name: string): Test => ({ ...FAMILIES.player, name, family: 'player' })
const team = (name: string): Test => ({ ...FAMILIES.team, name, family: 'team' })

const TESTS: Record<AccuracyKind, Test> = {
  ban_in_list: {
    name: 'The next ban',
    right: 'Right when they banned one of the five champions we listed.',
    on: 'bans',
    guess: "the league's five most banned champions",
  },
  ban_names_gone: {
    name: 'Every name on the ban list',
    right: 'Right when a champion we listed was banned or picked by the end of the draft.',
    on: 'listed names',
    guess: "the league's five most banned champions",
  },
  pick_in_list: {
    name: 'The next pick',
    right: 'Right when they picked one of the five champions we listed.',
    on: 'picks',
    guess: "the league's five most picked champions",
  },
  pick_first: {
    name: 'The next pick, first name only',
    right: 'Right when they picked the champion at the top of our list.',
    on: 'picks',
    guess: "the league's most picked champion",
  },
  pick_reply: {
    name: 'The reply to a pick',
    right: 'Right when they picked one of their five usual replies to that champion.',
    on: 'picks',
    guess: RECENT_MIX,
    note: TOP_LEAGUES,
  },
  ban_shield: {
    name: 'The pick after a ban',
    right: 'Right when they picked one of their five usual picks after that ban.',
    on: 'picks',
    guess: RECENT_MIX,
    note: TOP_LEAGUES,
  },
  next_game_in_list: {
    name: 'Picks in the next game of a series',
    right: 'Right when the player picked one of the ten champions we listed.',
    on: 'picks',
    guess: "the player's ten most played champions still open",
  },
  instead_in_list: {
    name: 'The replacement when a champion is gone',
    right: 'Right when the player picked one of the three champions we listed.',
    on: 'picks',
    guess: "the league's three most picked open champions in the role",
  },
  win_gate: {
    name: 'The team with the clearly better record',
    right: 'Right when that team won.',
    on: 'games',
    guess: 'the blue side wins',
  },
  win_estimate: {
    name: 'Chance to win the game',
    right: 'A percent, not a yes or no. It came closer to the results than the side alone.',
    on: 'games',
  },
  win_draft: {
    name: 'What the draft adds to that chance',
    right: 'Held when the chance came closer to the results with the picks counted in.',
    on: 'games',
    guess: 'the chance without the picks',
  },
  ban_line: {
    name: 'Bans a team repeats',
    right: 'Held when a champion they often ban was banned again at their next event.',
    on: 'games',
    guess: 'how often other teams ban that champion',
  },
  protect: {
    name: 'Bans aimed at their best champions',
    right: 'Held when opponents banned one of the three champions they play most.',
    on: 'bans checked in first games',
    guess: 'how often the league bans that champion',
  },
  after_win_red: {
    name: 'Red side after a win',
    right: 'Held when a team that took red after a win did so again at its next event.',
    on: 'games after a win',
    guess: 'how often the league takes red',
  },
  gd15: team('Gold lead at 15:00'),
  cs15: {
    name: 'Creep score at 15:00',
    right: 'Held when a player above or below their role in earlier games stayed so in later ones.',
    on: 'games of one player',
    guess: SAME_RECORD.replace('teams', 'players of teams'),
  },
  vision: team('Vision score per minute'),
  wards_cleared: team('Wards cleared per minute'),
  dragon_share: team('Share of the dragons'),
  outer_plates: team('Outer-turret plates'),
  control_wards: team('Control wards bought'),
  fresh_picks: {
    name: 'Champions played for the first time',
    right: 'Held when players brought more new champions later in a series.',
    on: 'picks',
  },
  maps_wards: {
    name: 'Where a team places wards',
    right: 'Held when their ward spots came back at the next event.',
    on: "pairs of a team's events",
    guess: 'where the other teams ward',
  },
  lane_flag: {
    name: 'Who leads the lane at 15:00',
    right: 'Held when the champion we named had more gold at 15:00.',
    on: 'lanes',
    guess: 'a coin flip',
  },
  ban_impact: {
    name: "Banning a player's champion",
    right: 'Held when teams won a little less often with the champion banned.',
    on: 'champions banned',
    guess: 'games with the champion open',
  },
  proven_bans: {
    name: "Bans on the opponent's proven champions",
    right: 'Held when a team that bans them more than others kept doing so.',
    on: 'games of one team',
    guess: SAME_RECORD,
  },
  player_pools: {
    name: 'Which champion a player picks',
    right: 'Right when the pick was in the pool we show for the player.',
    on: 'picks',
    guess: "the player's most played champions",
  },
  champion_habits: {
    name: 'First bans a team repeats',
    right: 'Right when they banned a champion they had banned early most often before.',
    on: 'bans',
    guess: RECENT_MIX,
  },
  head_to_head: {
    name: 'Past meetings',
    right: 'Held when the winner of earlier meetings won again.',
  },
  replay_next_action: {
    name: 'The next step of a draft',
    right: 'Right when the next ban or pick was one we listed.',
    on: 'draft steps',
    guess: RECENT_MIX,
    note: TOP_LEAGUES,
  },
  first_item_clock: player('Time of the first item'),
  first_item_by_12: player('First item by 12:00'),
  level_6: player('Time of level 6'),
  level_11: player('Time of level 11'),
  level_16: player('Time of level 16'),
  ultimates_per_game: player('Ultimates per game'),
  trait_vision_per_min: player('Vision per minute'),
  trait_wards_cleared_per_min: player('Wards cleared per minute'),
  trait_damage_share: player('Share of the damage'),
  trait_cs_per_min_15: player('Creep score per minute at 15:00'),
  trait_cs_diff_10: player('Creep score lead at 10:00'),
  trait_cs_diff_15: player('Creep score lead at 15:00'),
  trait_cs_diff_20: player('Creep score lead at 20:00'),
  trait_xp_diff_10: player('Experience lead at 10:00'),
  trait_xp_diff_15: player('Experience lead at 15:00'),
  trait_xp_diff_20: player('Experience lead at 20:00'),
  trait_gold_diff_10: player('Gold lead at 10:00'),
  trait_gold_diff_15: player('Gold lead at 15:00'),
  trait_gold_diff_20: player('Gold lead at 20:00'),
}

export const testOf = (kind: AccuracyKind): Test => TESTS[kind]

export const HISTORY: Record<HistoryKind, string> = {
  side_by_game: 'Side by game of the series',
  team_bans: 'Bans aimed at them',
  opponent_bans: 'Bans they aim at others',
  jungle_start: 'Jungle starts',
  kill_maps: 'Where kills happened',
  death_maps: 'Where deaths happened',
  match_history: 'Match history',
  last_games: 'Last games',
  first_takes: 'First objectives',
  turrets: 'Turret takes',
}
