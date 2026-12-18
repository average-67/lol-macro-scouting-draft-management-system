# Demo page

`index.html` is one self-contained page that shows what the API answers, laid out the way the final app could show it. Each section answers one question from the Category 2 brief, opens with a sentence built from the data and then shows a table, bar list, chart or map. Every number carries its sample size (x/n), and a thin tag when it rests on fewer than 8.

| Section | Brief item | Routes |
| -- | -- | -- |
| Matchup | strength and lineups | `/api/teams/{team}/matchup`, `/players`, `/habits` |
| What they repeat | pick and ban tendencies that repeat most | `/api/teams/{team}/habits`, `/matchup` |
| Fearless: how their draft shifts by game | the draft in games 3, 4 and 5 | `/api/teams/{team}/habits` (`fearless`) |
| Draft board | Fearless organizer: simulate and track pick and ban steps, burned champions, series ledger | `POST /api/draft/board`, `POST /api/draft/fearless` |
| How to win the draft | first bans, what they take from us, live win-rate impact | `/api/teams/{team}/matchup` (`our_bans`, `their_bans`), `/habits`, `/api/reference` (`evaluation`) |
| Macro context | jungle start, first turret, gold, wards, turrets, lanes | `/api/teams/{team}/objectives` (with `jungle`), `/economy`, `/maps/{kind}` |
| Can the lists be trusted? | walk-forward scoring of the lists | `/api/reference` (`evaluation`) |

The API answers codes and values only. The page words every sentence from one `WORDS` table per code enum (errors, verdicts, notes, reasons), and builds `x/n unit` from each `Rate`.

Tests: `node --test demo/test.cjs` (no install; CI runs it).

## Run it

1. Start the API: `uv run lol-draft serve` (over the app database from `uv run lol-draft export`).
1. Open `http://127.0.0.1:8100/`: the API serves the page at `/`, so no CORS setup is needed. Or open `demo/index.html` as a file. A hosted server does not answer `file://` pages: serve the folder (`python3 -m http.server -d demo -b 127.0.0.1 8770`), start the API with `LOL_DRAFT_CORS_ORIGINS=http://127.0.0.1:8770` and open `http://127.0.0.1:8770/`.

The page calls the server it came from (`http://127.0.0.1:8100` when opened as a file); add `?api=http://host:port` to the address for another server, or set it under Connection. A hosted server only answers browser origins listed in `LOL_DRAFT_CORS_ORIGINS`, and asks for the password when `LOL_DRAFT_PASSWORD` is set. A section whose request fails shows the sentence for its error code.

Champion icons and the map image load from Riot's Data Dragon; the page shows Riot's legal notice.
