# JetBrains tools

How we used JetBrains tools, with evidence. The story for judges is [AI_SHOWCASE.md](../AI_SHOWCASE.md); this file keeps the tool list, the review findings and the session Log behind it.

## Tools

| Tool | Used for | Highlights |
| -- | -- | -- |
| Junie (PyCharm panel, Air, CLI) | coding agent: its own tooling, branch rebuild, test-first fixes, comment cut | `1c5bdd0`, `41e21d2`, `edda66f` to `e96b3d0`, `e7ad358`; [PR #3](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/3) plan |
| JetBrains Air | agentic code review of `feat/backend`, twice | [review](img/2026-12-09-air-review.png); findings and fixes below |
| DataGrip | read-only queries over the app database `backend/data/app.duckdb` | [before](img/2026-12-09-datagrip-teams-before.png), [after](img/2026-12-09-datagrip-teams-after.png), `backend/sql/` |
| PyCharm | inspections, run configurations, HTTP client, debugger | [HTTP client](img/2026-12-09-pycharm-http-client.png), [debugger](img/2026-12-09-pycharm-debugger.png), `backend/http/` |
| Qodana | PyCharm's inspections over the backend and on every pull request | `qodana.yaml`, `.github/workflows/code_quality.yml` |

## Evidence in this repository

| Where | What it shows |
| -- | -- |
| `.idea/` | shared run configurations, inspection profiles and data sources |
| `.air/review/review-prompt.md` | the checklist for Air code review |
| `.agents/skills/` | nine review, TDD, debugging and verification skills Junie loads (MIT, sources pinned) |
| `.idea/dataSources.xml`, `.idea/sqldialects.xml`, `backend/sql/` | the read-only DataGrip connection to the aggregate app database and the queries that cross-check the API |
| `qodana.yaml` | PyCharm's inspections as a Qodana run (community Python linter in Docker, no token) |
| `.junie/rules/project.md` | Junie rules: commit and pull request attribution, tasks, this Log |
| `.aiassistant/rules/` | AI Assistant project rules |
| `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md` | guidelines that Junie and Air agents follow |
| [PR #3](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/3) | the plan and task list Junie built: the spec-driven workflow JetBrains recommends (moved out of the repo on 2026-12-09) |
| Commits | `git log --grep "Co-authored-by: Junie"` and `git log --grep "Assisted-by:"` |
| Pull requests | the JetBrains tools ticked in each description |
| `CHANGELOG.md` | every change, generated from the commits |
| `docs/img/` | screenshots, named `YYYY-MM-DD-tool-topic.png` |

## Air review findings and their fixes

The second Air review wrote 41 failing synthetic tests, 32 distinct findings; Claude Code triaged them from the code, and a Junie Lite rerun added 14 more. Every fix is one test-first Junie commit.

| Finding | Fix |
| -- | -- |
| One-game remainders: across season and event windows, by game number, in recency buckets and role slots | `ad437bb`, `877c7d6`, `d805daa` |
| A rate or lift resting on one game: hidden blind rate, any unit, two players sharing a role | `edda66f`, `0b5af1c`, `351d501` |
| Champion facts, filter values and teams resting on one game | `a94cd9e`, `e2dbf38`, `27a1844`, `fc69867`, `5826498` |
| Means without their own counts (gold splits, league mean) | `53d261d` |
| Cache key order, the 15-point cutoff as a float | `bd45c3e`, `f14c034` |
| Draft habits: first pick, slots and bans out of sequence; flex champions' rank | `7d62d93`, `61e8c7a` |
| Role votes using future games; equal start times | `a2ec63f`, `9977885` |
| Evaluation: unknown season, short ban list, tied start times | `75f349f` |
| Unknown champion with a role, blank champion as a pick | `8e2130b`, `7564416`, `9336852` |
| Feed reversals: `!` in the type, the exact event, a later clock | `d3281ec`, `1229dff`, `a9fc070` |
| Partial position deltas | `291a399` |
| A failed ingest empties the build; `evaluate` can overwrite it; stale exports served | `8e499df`, `60e3970`, `708e97d` |
| API input: `game1_holder`, list sizes, body size, forwarded address, OPTIONS, echoed field paths | `32c2ddb`, `6e61b7f`, `3599c5d`, `43d0038`, `fa7231f`, `44d12a1`, `e9657c6` |
| Demo: best-of-1 series, window change, password sent to another API origin | `98c9b39`, `a3b816d` |
| Evaluation scored without the served floor | `c6fdb53` |
| 8 leads: wrong test, needs real feeds, or a stricter rule than ours | Not a bug, from the code |

## Log

One row per notable session, newest at the bottom. Keep cells short; details belong in the pull request.

| Date | Who | Tool | Task | What it did | Kept or changed | Evidence |
| -- | -- | -- | -- | -- | -- | -- |
| 2026-11-29 | Junie | Junie | Draft implementation plan and task phases | Read project guidance and requirements; filled the approach and three requirement-mapped phases, created checkable phase tasks with checkpoints | Kept existing stack and hosted-demo choices; added MVP, next-level, and release phases | `docs/plan.md`, `docs/tasks.md` |
| 2026-11-29 | Junie | Junie | Clarify Riot IP and asset rules | Checked Riot's General Policies and aligned asset guidance with this coach-facing analytics tool | Kept | [AGENTS.md](../AGENTS.md), PR #3 |
| 2026-11-29 | Junie | Junie | Review project setup and prepare planning PR | Reviewed documentation and tooling changes and fetched latest `main` | Kept the phased scope; left frontend-specific guidance to the other developer; pending developer review | `docs/plan.md`, `docs/tasks.md` |
| 2026-12-01 | bury7 | Junie | Regenerate the task list from the research-based plan | Rewrote `docs/tasks.md` into five phases and 50 tasks from the new `docs/plan.md`, then committed the research, plan and requirements docs, which were written with Claude Code | Kept the structure; review found six scope errors (next row) | [PR #3](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/3) |
| 2026-12-01 | bury7 | Junie | Fix task scope and open the planning PR | Applied six review fixes: limited "synthetic data" to tests (it had spread to the demo and video), moved tool-evidence tasks to phase 1, added champion icons, dropped an unenforceable AI-processing check and a pointless trailer test; pushed and opened PR #3 | Kept; the scope mistakes are a useful agent-error example for `AI_SHOWCASE.md` | PR #3 |
| 2026-12-01 | bury7 | Junie | Cover the feature catalogue and rebase | Added tasks for 16 catalogue features missing from the list (52 tasks), pointed each to its metric definition, rebased the branch onto `main` to clear conflicts from a squash merge | Kept; CI green on all five checks | PR #3 |
| 2026-12-01 | bury7 | Junie (Junie Lite, `gpt-6-luna`) | Summarize the research and plan back to us | Read research, plan, tasks and requirements without editing, and answered five questions: product and screens, the three findings that changed the plan, macro metrics, draft rules, tasks per phase | Kept; answers matched the docs. Session stats cover all of today's Junie work: 7.8M tokens, 200 tool calls, +196/-76 lines in 11 files | [summary](img/2026-12-01-junie-docs-summary.png), [stats](img/2026-12-01-junie-docs-stats.png) |
| 2026-12-03 | bury7 | Claude Code (not a JetBrains tool) | Rebuild the backend from the tested rules | Wrote the design and an 18-task plan, then built ingest, engine, API, replay and hosted bundle test-first on synthetic fixtures (82 tests); replayed 2025-2026 on the real data for the benchmark | Kept the plan's design; rulings recorded in the pull request | the research archive, benchmark (research archive) |
| 2026-12-05 | bury7 | Claude Code (not a JetBrains tool) | Test iTero's analytics ideas and build the prep sheet | Read all 42 iTero articles and hand-saved coach-note pages; tested 21 ideas walk-forward on the data; rebuilt lane counters, ban ranking, side-aware objectives, a gold-minute fix, the rookie tag; added the printable prep sheet, tooltips and colours | 7 ideas shipped, 11 cut, 3 inconclusive; CSV replaced by PDF | research archive (outside the repo) |
| 2026-12-09 | bury7 | Junie (PyCharm panel) | Formatter broke Junie's own skill and command files | Found that the mdformat hook turned YAML frontmatter into headings; excluded `.junie/` and `.agents/` from mdformat, restored both frontmatters, fixed the skill's stale path to `services/draft/scoring.py`; ran prek twice and compared file hashes. 1m 18s, 420k tokens, 25 tool calls (junie-lite/gpt-6-luna) | Kept as is | `526096d`, [result](img/2026-12-09-junie-frontmatter-fix.png), [stats](img/2026-12-09-junie-frontmatter-stats.png) |
| 2026-12-09 | bury7 | Junie CLI (headless, default model mix) | Land the backend on a clean branch | Rebuilt the local branch as 12 area commits on `feat/backend` in a worktree, kept both tools' trailers, proved an empty diff against the source, ran unit tests, the OpenAPI check and prek. 58 model calls, about $0.09 | Kept | `feat/backend` (`fc9a3fa` to `de6093e`) |
| 2026-12-09 | bury7 | Junie | Fix the health team count | Reproduced the mismatch on synthetic data; counted scouted catalog teams in the manifest and updated the contract | Kept after review: health now counts the catalog; `EXPORT_VERSION` 8 stops a stale database from serving. 94 model calls, about $0.23 | `41e21d2`, `backend/tests/integration/api/test_health.py` |
| 2026-12-09 | bury7 | Junie | Declare the direct Starlette dependency | Reproduced the missing declaration with a unit test; declared Starlette and updated the lockfile | Kept; its test only checks `pyproject.toml`, a config check rather than behaviour. 56 model calls, about $0.08 | `84f7927`, `backend/tests/unit/test_dependencies.py` |
| 2026-12-09 | bury7 | DataGrip (with PyCharm MCP) | Cross-check the API against the app database | A read-only DuckDB source on `app.duckdb` and three queries in `backend/sql/`; `health_vs_teams.sql` showed `/api/health` would report 45 teams while `/api/teams` lists 44, which became Junie's fix `41e21d2`; schema diagram; DataGrip AI explained the `answers` key | Kept | [before](img/2026-12-09-datagrip-teams-before.png), [after re-export](img/2026-12-09-datagrip-teams-after.png), [schema](img/2026-12-09-datagrip-schema.png), [diagram](img/2026-12-09-datagrip-schema-diagram.png), [AI](img/2026-12-09-datagrip-ai-answers.png) |
| 2026-12-09 | bury7 | Air in PyCharm (Junie agent, GPT-6.2 Astra, high effort) | Review `feat/backend` against `main` | Loaded the code-review and requesting-code-review skills, split the review across three subagents, and probed leads with temporary synthetic API tests: the gold curve publishes the all-games mean next to win and loss means, the API cache sorts repeated filter values, the demo keeps a saved password when the API address changes. The session stalled after 1 h before posting its notes | Leads checked by hand; the gold-curve one is real (next row) | session in Air |
| 2026-12-09 | bury7 | Junie in Air (GPT-6.2 Astra) | Fix the gold-curve leak the Air review found | Test-first on synthetic rows: recovered the exact -400 lead of a lone loss and of a lone win, then hid both split means unless 2 wins and 2 losses reach the minute, added a leak-scan rule, bumped `EXPORT_VERSION` to 9. 3 min 21 s, 1.0M tokens, 44 tool calls. Re-export: 7,395 of 8,327 minute splits still shown | Kept | `1c5bdd0`, [result](img/2026-12-09-junie-gold-leak-fix.png), [stats](img/2026-12-09-junie-gold-leak-stats.png) |
| 2026-12-09 | bury7 | PyCharm HTTP client | Run the API requests with their response tests | `backend/http/catalog.http` against the served app database: every response test passed | Kept | [screenshot](img/2026-12-09-pycharm-http-client.png) |
| 2026-12-09 | bury7 | PyCharm debugger | Step through a live draft-board request | Debugged `lol-draft serve` (now a Python run configuration), sent the board request from the HTTP client, stopped at the route (`api/routes/draft.py:77`) and stepped into `build_board`, so the screenshots show only the request and the call stack; retaken after the second Air review flagged roster names in the first shots | Kept | [variables](img/2026-12-09-pycharm-debugger.png), [stack](img/2026-12-09-pycharm-debugger-stack.png) |
| 2026-12-09 | bury7 | Qodana (community Python linter, Docker) | Run PyCharm's inspections over the backend | 88 results: no new bug; the warnings were false positives (a `return` inside `with`, PEP 695 `type` aliases, dataclass-style classes) and are now excluded in `qodana.yaml`; the two real issues the IDE found earlier were already fixed by Junie | Kept | `qodana.yaml` |
| 2026-12-09 | bury7 | Junie CLI (headless) | Cut code comments to the why | Removed comments that restated the code across 54 files, 396 to 234 comment lines, kept `shortcut:` notes, pragmas and the export history; tests and prek pass. 239 model calls, about $0.73 | Kept; Claude Code compared every changed file's syntax tree before and after: no code changed | `e7ad358` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Bring `docs/backend-guide.md` in line with the code | Compared every statement with the code and fixed 13, each with the file:line that proves it (values-only API, `Rate` fields, Wilson bounds, CI, Docker); listed 3 stale lines elsewhere, which Claude Code fixed | Kept after spot checks | `b4ac879`, `bd4e5e8` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Port two export safety fixes from the VALORANT app | Given the VALORANT commits as patches: `ingest` refuses an output inside `backend/data/`, `export` refuses to overwrite its build, and the export temp file is unique and removed on failure; test-first, 309 tests and prek pass. 94 model calls, about $0.19 | Kept; the code matches the VALORANT version apart from the package | `5fb75b1`, `753e70e` |
| 2026-12-09 | bury7 | Air (Junie agent, then Junie Lite) | Second review of `feat/backend` against `origin/main` | A first run confirmed 41 leads with throwaway synthetic tests before its subagents stalled; Claude Code triaged them from the code (22 real bugs, 2 in the demo, the rest wrong tests or design choices). A Junie Lite rerun reproduced 14 more cases and posted review comments: one-game champion facts, the `evaluate` overwrite, the failed ingest, reversed feed events, unbounded API input, means without their own counts | Kept as the fix list | [review](img/2026-12-09-air-review.png) |
| 2026-12-09 | bury7 | Junie CLI (Junie Lite, separate worktree) | Fix the review's privacy findings, batches 1 and 2 | One test-first commit each: no lift beside a hidden rate, the exact 15-point cutoff, the cache key order, one-game remainders across seasons and events and by game number, recency buckets and role slots, two players sharing a role, a rate whose whole sample is one game | Kept, diff checked by Claude Code | `edda66f` to `0b5af1c` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, separate worktree) | Fix the review's correctness findings, batches 3 and 4 | Draft order by sequence, flex champions, lanes 404, blank picks, evaluation timing, role votes without future games, `!` reversals, merged-state positions, a failed ingest keeps the build, stale exports refused, one-game filter values, demo best-of-1 | Kept after a second review by a Claude Code subagent, which found two regressions here and one in batch 5, fixed in batch 6 | `7d62d93` to `98c9b39` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, separate worktree) | Fix the Junie Lite rerun's 14 findings, batch 5 | Champion facts and means carry their counts, `evaluate` refuses to overwrite the build, one-game teams dropped, event slugs never collide, API input bounded (`game1_holder`, list sizes, a 64 KiB body cap, Vercel-only forwarded address, structured OPTIONS 405, clipped field paths), equal start times pinned; 355 tests pass | Kept, diff checked by Claude Code | `a94cd9e` to `3ad267c` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, separate worktree) | Fix the second review's three regressions and align with the VALORANT backend, batch 6 | A reversal with a later clock undoes its event; rare champions keep their league-wide role; filter values follow the floor in the writer and leak scan; the demo password stays with its API origin; settings, rate limit and `evidence.py` match the VALORANT backend; 359 tests pass | Kept, diff checked by Claude Code | `a9fc070` to `e96b3d0` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, read-only) | Fact-check `AI_SHOWCASE.md` and this file against the repository | Checked 108 claims with git, the file tree and the test suite; flagged wrong commit ranges, an overstated Qodana scope, the Junie Action secret gate, HTTP test counts and the screenshot wording | Kept the corrections that held up; one claim it flagged (the formatter fix folded into the rebuilt branch) was right on a closer look | `543c496` |
| 2026-12-10 | bury7 | Junie | Score evaluation with the served privacy floor | Reproduced the false hit on synthetic data; evaluated snapshots through `counter_rows` and `CounterDao` before the shared `Drafter`; bumped the evaluation cache version | Kept in the fix commit; pending developer review | `c6fdb53`, `backend/tests/integration/services/test_evaluation.py` |
| 2026-12-10 | bury7 | Junie | Clear Qodana shadowing, static-helper and unbound-comprehension findings | Renamed shadowing locals, marked stateless helpers static, expanded the walrus comprehensions, and corrected the listed test scopes | Kept; no behavior changes | `backend/`, `uv run pytest backend -q`, `uv run prek run --all-files` |
| 2026-12-10 | bury7 | Qodana Cloud | Analyse the pull request | 40 new problems (3 warnings, all false alarms; 37 notices); Junie Lite fixed them, a local Qodana run in Docker then showed 0 | Kept | before: [comment](img/2026-12-10-qodana-pr-comment.png), [Qodana Cloud](img/2026-12-10-qodana-cloud.png); after: [comment](img/2026-12-10-qodana-pr-comment-after.png), [Qodana Cloud](img/2026-12-10-qodana-cloud-after.png), `e062040` |
| 2026-12-10 | bury7 | Junie CLI (Junie Lite, read-only) | Review the meta window commit `e23ac6b` | Traced the export and leak scan; found two ways to get one game back: the meta answer against another window's side slice, and the head-to-head games of a matchup | Kept: Claude Code wrote both failing tests, then widened the meta range against every side, game and opponent cut | `test_meta_window_never_leaves_one_game_of_a_side_slice`, `..._against_an_opponent` |
| 2026-12-10 | bury7 | Junie | Clear Qodana shadowing notice in `_meta` | Renamed the local `games` binding to `window_games`; ran prek and backend tests | Kept; behavior unchanged | `answers.py`, 369 backend tests |
