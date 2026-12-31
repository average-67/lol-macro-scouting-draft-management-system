import type { AccuracyKind } from '@/api/generated'

export type Test = {
  name: string
  right: string
  on?: string
  guess?: string
  family?: 'player' | 'team'
}

export const GAMES = [
  {
    title: 'Plain counts',
    size: 'About 10,500 games',
    text: 'Checked on every game the app shows: champions, bans, dragons, turrets, team records and earlier meetings.',
  },
  {
    title: 'Everything else',
    size: 'About 1,700 games',
    text: 'Checked on the hackathon games only: LCK, LEC, LCS and LTA. These need minute by minute data, which only they have, or a rule that learned from those games.',
  },
]

const SAME_RECORD = 'teams that win about as often'
const RECENT_MIX =
  "the favourites of the league and of the team's last games in the roles still open"

export const FAMILIES: Record<NonNullable<Test['family']>, Test> = {
  player: {
    name: 'Player numbers',
    right:
      'Right when a player above or below their role in their last 20 games was so again in the next one.',
    on: 'games of one player',
    guess: 'what all players in the role do',
  },
  team: {
    name: 'Team numbers',
    right:
      'Right when a team above or below the league in its last 20 games was so again in the next one.',
    on: 'games of one team',
    guess: 'what all teams do',
  },
}

const player = (name: string): Test => ({ ...FAMILIES.player, name, family: 'player' })
const spots = (name: string, on: string): Test => ({
  name,
  on,
  right:
    "Held when the five spots where they were furthest above their league got more of their next game than of other teams' games.",
  guess: 'how often other teams in the league are in those spots',
})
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
    right: 'Right when they picked one of the five champions we listed for that role.',
    on: 'picks',
    guess: "the league's five most picked champions in the role",
  },
  pick_first: {
    name: 'The next pick, first name only',
    right: 'Right when they picked the champion at the top of our list for that role.',
    on: 'picks',
    guess: "the league's most picked champion in the role",
  },
  pick_reply: {
    name: 'The reply to a pick',
    right:
      "Right when they picked one of the five champions we listed after the opponent's last pick.",
    on: 'picks',
    guess: RECENT_MIX,
  },
  ban_shield: {
    name: 'The pick after the last step',
    right:
      'Right when they picked one of the five champions we listed after the ban or pick before it.',
    on: 'picks',
    guess: RECENT_MIX,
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
    name: 'Who wins the game',
    right: 'Right when the team we gave the better chance won.',
    on: 'games',
    guess: 'the team with the better record this season wins',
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
  after_loss_first_pick: {
    name: 'First pick after a loss',
    right:
      'Right when the team did after a loss what it mostly did before: take first pick, or not.',
    on: 'games after a loss',
    guess: 'what most teams did after a loss lately',
  },
  gd15: team('Gold lead at 15:00'),
  cs15: { ...FAMILIES.player, name: 'Creeps per minute to 15:00' },
  vision: team('Vision score a minute'),
  wards_cleared: team('Wards cleared a minute'),
  dragon_share: team('Dragon share'),
  outer_plates: team('Turret plates'),
  control_wards: team('Control wards bought'),
  turret_share: team('Turrets taken'),
  first_takes: {
    name: 'First objectives',
    right:
      'Right when a team that usually got the first turret, herald, dragon or grubs, or usually missed it, did so again.',
    on: 'first takes',
    guess: 'what all teams do on that side',
  },
  fresh_picks: {
    name: 'Champions played for the first time',
    right:
      'Held when players brought a new champion more often from game 3 of a series than in game 1.',
    on: 'picks',
    guess: 'game 1',
  },
  maps_wards: spots('Where a team places more wards than others', 'wards'),
  maps_kills: spots('Where a team gets more kills than others', 'kills'),
  maps_deaths: spots('Where a team dies more often than others', 'deaths'),
  lane_flag: {
    name: 'Who leads the lane at 15:00',
    right: 'Held when the champion we named had more gold at 15:00.',
    on: 'lanes',
    guess: 'the player with the bigger lead at 15:00 in earlier games',
  },
  ban_impact: {
    name: "Banning a player's champion",
    right: 'Held when teams won a little less often with the champion banned.',
    on: 'champions banned',
    guess: 'the same teams and champions with it open',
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
    guess: "as many champions, the player's most played in the last 40 games",
  },
  champion_habits: {
    name: 'First bans a team repeats',
    right: 'Right when an early ban was one of the three champions they ban early most often.',
    on: 'bans',
    guess: 'the three champions all teams ban early most often',
  },
  head_to_head: {
    name: 'Past meetings',
    right: 'Right when the team that won more of the earlier meetings won again.',
    on: 'games',
    guess: 'the team with the better record wins',
  },
  side_by_game: {
    name: 'Side by game of the series',
    right: 'Right when a team took in game 1 the side it mostly took before.',
    on: 'first games of a series',
    guess: 'the team with the worse record takes red',
  },
  last_games: {
    name: 'Form in the last 5 games',
    right: 'Right when the team with the better last 5 games won.',
    on: 'games',
    guess: 'the team with the better record this season wins',
  },
  jungle_start: {
    name: 'Jungle starts',
    right:
      'Right when a team that started on the top side more often than its league, or less, did so again.',
    on: 'games of one team',
    guess: 'what all teams do on that side',
  },
  turrets: {
    name: 'Lane of the first turret',
    right: 'Right when a team took its first turret in the lane where it mostly did before.',
    on: 'games',
    guess: 'the lane most teams take first',
  },
  team_bans: {
    name: 'Bans aimed at them',
    right: 'Held when a champion often banned against a team was banned against it again.',
  },
  opponent_bans: {
    name: 'Bans they aim at others',
    right: 'Held when a champion a team often bans against one opponent was banned there again.',
  },
  match_history: {
    name: 'Match history',
    right: "Our counts of dragons and other takes in each game against GRID's own totals.",
    on: 'team games',
  },
  first_item_clock: player('Time of the first item'),
  first_item_by_12: player('First item by 12:00'),
  level_6: player('Time of level 6'),
  level_11: player('Time of level 11'),
  level_16: player('Time of level 16'),
  ultimates_per_game: player('Ultimates a game'),
  trait_vision_per_min: player('Vision score a minute'),
  trait_wards_cleared_per_min: player('Wards cleared a minute'),
  trait_damage_share: player('Share of team damage'),
  trait_cs_per_min_15: player('Creeps per minute to 15:00'),
  trait_cs_diff_10: player('Creeps lead at 10:00'),
  trait_cs_diff_15: player('Creeps lead at 15:00'),
  trait_cs_diff_20: player('Creeps lead at 20:00'),
  trait_xp_diff_10: player('Experience lead at 10:00'),
  trait_xp_diff_15: player('Experience lead at 15:00'),
  trait_xp_diff_20: player('Experience lead at 20:00'),
  trait_gold_diff_10: player('Gold lead at 10:00'),
  trait_gold_diff_15: player('Gold lead at 15:00'),
  trait_gold_diff_20: player('Gold lead at 20:00'),
}

export const testOf = (kind: AccuracyKind): Test => TESTS[kind]
