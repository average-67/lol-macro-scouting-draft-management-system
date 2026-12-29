# What this app is, for the modules that are the same text in the League and VALORANT apps.

NAME = "lol-draft"
GAME = "League of Legends"
TITLE = "lol"  # GRID's short name of this app's game: the only title it downloads
PORT = 8100
CACHED = 256  # GET answers kept in memory; the app database is read-only while the app runs
COUNT_NOTE = "Every share comes as count of total; grey a total under 8."  # MCP tools
EVALUATES = "score the draft lists for the export's reference and docs/evaluation.md"

# whose teams get pages: the teams of the starter data by default, the leagues Cloud9 plays in for
# the quick preset
STARTER = "starter"
INTERNATIONAL = ("Worlds", "MSI", "First Stand", "Americas Cup")
C9_PAGES = ("LCS", "LTA North", "LTA Cross-Conference", *INTERNATIONAL)
PAGES = (STARTER,)
PAGES_VAR = "LOL_DRAFT_PAGE_LEAGUES"
