export const API_DOWN_TITLE = 'API not reachable'
export const API_DOWN_TEXT =
  "The data server isn't answering. In local development, check that the API is running on localhost, then try again."

export type Fix = 'wider' | 'reset' | 'retry' | 'start' | 'none'

export const CODES: Record<string, { text: string; fix: Fix }> = {
  no_games_in_window: { text: 'No games for this filter. Try Season or All.', fix: 'wider' },
  no_round_detail: {
    text: 'No in-game detail yet for this window: these games come from result-only data. Pick another window.',
    fix: 'wider',
  },
  window_not_found: {
    text: "This window doesn't exist for this team. Try Season or All.",
    fix: 'wider',
  },
  team_not_found: {
    text: "This team isn't in the data. Choose another team from the sidebar.",
    fix: 'start',
  },
  invalid_opponent: {
    text: 'No comparison: this team has no games in this window, or it is the same team. Pick another team or a wider window.',
    fix: 'wider',
  },
  champion_not_found: {
    text: "That one isn't in the data. Pick another from the list.",
    fix: 'none',
  },
  league_not_found: { text: "That league isn't in the data. Pick another league.", fix: 'reset' },
  map_not_found: { text: "That map isn't in the data. Pick another map.", fix: 'reset' },
  map_required: { text: 'Pick a map first.', fix: 'none' },
  invalid_request: {
    text: "That filter combination isn't valid. Reset the filters.",
    fix: 'reset',
  },
  invalid_draft_action: {
    text: "That step isn't allowed here. Undo the last step or start the series again.",
    fix: 'none',
  },
  picked_earlier: {
    text: 'That champion was picked in an earlier game and is locked. Pick another.',
    fix: 'none',
  },
  banned_this_game: {
    text: 'That champion is already banned in this game. Pick another.',
    fix: 'none',
  },
  wrong_turn: { text: "It isn't that team's turn. Undo the last step.", fix: 'none' },
  wrong_teams: {
    text: "The two teams don't match the series so far. Start the series again.",
    fix: 'none',
  },
  same_team: { text: 'Choose two different teams.', fix: 'none' },
  too_many_actions: {
    text: 'This game already has all its picks and bans. Mark the winner to go on.',
    fix: 'none',
  },
  invalid_winner: { text: 'Mark the winner as blue or red.', fix: 'none' },
  series_over: { text: 'The series is over. Start a new one.', fix: 'none' },
  game_incomplete: { text: 'Finish all picks and bans before marking the winner.', fix: 'none' },
  not_found: { text: "We couldn't find that. Go back to Start.", fix: 'start' },
  method_not_allowed: {
    text: 'The data server refused that request. Reload the page; if it keeps happening, copy the details and send them to us.',
    fix: 'retry',
  },
  rate_limited: {
    text: 'Too many requests at once. Wait a few seconds, then try again.',
    fix: 'retry',
  },
  unauthorized: {
    text: 'The data server refused access. Check that you opened the right address.',
    fix: 'none',
  },
}

export const CUTS: { param: string; key: string[]; label: string; team?: boolean }[] = [
  { param: 'opponent', key: ['vs'], label: 'Opponent', team: true },
  { param: 'game_number', key: ['game'], label: 'Game in series' },
  { param: 'side', key: ['side'], label: 'Side' },
]
export const REASONS: Record<string, string> = {
  same_team: 'It is the scouted team: pick a different one.',
  no_games_in_window: 'It has no games in this window.',
}
