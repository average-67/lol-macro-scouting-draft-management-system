from lol_draft.schemas.enums import FirstThing

FLAG_SHARE = 0.3  # a champion a team takes in this share of its games or more is a flag
FLAG_MIN_GAMES = 8  # ... over at least this many of its games (the thin mark)
PROTECT_TOP = 3  # comfort picks on the protect list
PROTECT_MIN_PICKS = 3  # picks in the recent games a comfort pick needs
PROTECT_RECENT = 30  # the team's latest games the comfort picks are read from
PROTECT_LEAGUE_GAMES = 150  # latest games the evaluation's league ban rate is read from

GOALS = {
    FirstThing.herald: "first_herald",
    FirstThing.grubs: "first_grubs",
    FirstThing.dragon: "first_dragon",
}
GOAL_GAMES = 10  # the team's latest games the early goals are counted over
TRAIT_EDGE = 3  # a trait is a flag for a player in the top or bottom this many of his role
TRAIT_MIN_RANKED = 8  # players in the role with the measure, at least
