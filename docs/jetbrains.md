# JetBrains tools

How we used JetBrains tools, with evidence. The Tools table becomes the Tooling Explanation on Devpost; the Log becomes `AI_SHOWCASE.md` for the Best AI-Powered Workflow Story bonus prize.

## Tools

| Tool | Used for | Highlights |
| -- | -- | -- |
| PyCharm | backend |  |
| DataGrip (or PyCharm's database tools) | exploring the DuckDB cache |  |
| WebStorm | frontend |  |
| JetBrains Air | agent tasks and agentic code review |  |
| Junie | coding agent | Turned the research-based plan into 52 testable tasks and opened [PR #3](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/3) |
| AI Assistant | chat, inline help and commit messages |  |

Highlights link to the best Log rows, pull requests or screenshots.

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
| `CHANGELOG.md` | the assisting tool next to each change |
| `docs/img/` | screenshots, named `YYYY-MM-DD-tool-topic.png` |

## Log

One row per notable session, newest at the bottom. Keep cells short; details belong in the pull request.

| Date | Who | Tool | Task | What it did | Kept or changed | Evidence |
| -- | -- | -- | -- | -- | -- | -- |
| 2026-11-29 | Junie | Junie | Draft implementation plan and task phases | Read project guidance and requirements; filled the approach and three requirement-mapped phases, created checkable phase tasks with checkpoints | Kept existing stack and hosted-demo choices; added MVP, next-level, and release phases | `docs/plan.md`, `docs/tasks.md` |
| 2026-11-29 | Junie | Junie | Clarify Riot IP and asset rules | Checked Riot's General Policies and aligned asset guidance with this coach-facing analytics tool | Pending developer review | [AGENTS.md](../AGENTS.md), PR #3 |
| 2026-11-29 | Junie | Junie | Review project setup and prepare planning PR | Reviewed documentation and tooling changes and fetched latest `main` | Kept the phased scope; left frontend-specific guidance to the other developer; pending developer review | `docs/plan.md`, `docs/tasks.md` |
| 2026-12-01 | bury7 | Junie | Regenerate the task list from the research-based plan | Rewrote `docs/tasks.md` into five phases and 50 tasks from the new `docs/plan.md`, then committed the research, plan and requirements docs, which were written with Claude Code | Kept the structure; review found six scope errors (next row) | [PR #3](https://github.com/average-67/lol-macro-scouting-draft-management-system/pull/3) |
| 2026-12-01 | bury7 | Junie | Fix task scope and open the planning PR | Applied six review fixes: limited "synthetic data" to tests (it had spread to the demo and video), moved tool-evidence tasks to phase 1, added champion icons, dropped an unenforceable AI-processing check and a pointless trailer test; pushed and opened PR #3 | Kept; the scope mistakes are a useful agent-error example for `AI_SHOWCASE.md` | PR #3 |
| 2026-12-01 | bury7 | Junie | Cover the feature catalogue and rebase | Added tasks for 16 catalogue features missing from the list (52 tasks), pointed each to its metric definition, rebased the branch onto `main` to clear conflicts from a squash merge | Kept; CI green on all five checks | PR #3 |
| 2026-12-01 | bury7 | Junie (Junie Lite, `gpt-6-luna`) | Summarize the research and plan back to us | Read research, plan, tasks and requirements without editing, and answered five questions: product and screens, the three findings that changed the plan, macro metrics, draft rules, tasks per phase | Kept; answers matched the docs. Session stats cover all of today's Junie work: 7.8M tokens, 200 tool calls, +196/-76 lines in 11 files | [summary](img/2026-12-01-junie-docs-summary.png), [stats](img/2026-12-01-junie-docs-stats.png) |
| 2026-12-03 | bury7 | Claude Code (not a JetBrains tool) | Rebuild the backend from the tested rules | Wrote the design and an 18-task plan, then built ingest, engine, API, replay and hosted bundle test-first on synthetic fixtures (82 tests); replayed 2025-2026 on the real data for the benchmark | Kept the plan's design; rulings recorded in the pull request | the research archive, benchmark (research archive) |
| 2026-12-05 | bury7 | Claude Code (not a JetBrains tool) | Test iTero's analytics ideas and build the prep sheet | Read all 42 iTero articles and hand-saved coach-note pages; tested 21 ideas walk-forward on the data; rebuilt lane counters, ban ranking, side-aware objectives, a gold-minute fix, the rookie tag; added the printable prep sheet, tooltips and colours | 7 ideas shipped, 11 cut, 3 inconclusive; CSV replaced by PDF | research archive (outside the repo) |
| 2026-12-09 | bury7 | Junie (PyCharm panel) | Formatter broke Junie's own skill and command files | Found that the mdformat hook turned YAML frontmatter into headings; excluded `.junie/` and `.agents/` from mdformat, restored both frontmatters, fixed the skill's stale path to `services/draft/scoring.py`; ran prek twice and compared file hashes. 1m 18s, 420k tokens, 25 tool calls (junie-lite/gpt-6-luna) | Kept as is | `526096d`, [result](img/2026-12-09-junie-frontmatter-fix.png), [stats](img/2026-12-09-junie-frontmatter-stats.png) |
| 2026-12-09 | bury7 | Junie CLI (headless, default model mix) | Land the backend on a clean branch | Rebuilt the local branch as 12 area commits on `feat/backend` in a worktree, kept both tools' trailers, proved an empty diff against the source, ran unit tests, the OpenAPI check and prek. 58 model calls, about $0.09 | Kept | `feat/backend` (`fc9a3fa`..`de6093e`) |
| 2026-12-09 | bury7 | Junie | Fix the health team count | Reproduced the mismatch on synthetic data; counted scouted catalog teams in the manifest and updated the contract | Kept after review: health now counts the catalog; `EXPORT_VERSION` 8 stops a stale database from serving. 94 model calls, about $0.23 | `41e21d2`, `backend/tests/integration/api/test_health.py` |
| 2026-12-09 | bury7 | Junie | Declare the direct Starlette dependency | Reproduced the missing declaration with a unit test; declared Starlette and updated the lockfile | Kept; its test only checks `pyproject.toml`, a config check rather than behaviour. 56 model calls, about $0.08 | `84f7927`, `backend/tests/unit/test_dependencies.py` |
| 2026-12-09 | bury7 | DataGrip (with PyCharm MCP) | Cross-check the API against the app database | A read-only DuckDB source on `app.duckdb` and three queries in `backend/sql/`; `health_vs_teams.sql` showed `/api/health` would report 45 teams while `/api/teams` lists 44, which became Junie's fix `41e21d2`; schema diagram; DataGrip AI explained the `answers` key | Kept | [before](img/2026-12-09-datagrip-teams-before.png), [after re-export](img/2026-12-09-datagrip-teams-after.png), [schema](img/2026-12-09-datagrip-schema.png), [diagram](img/2026-12-09-datagrip-schema-diagram.png), [AI](img/2026-12-09-datagrip-ai-answers.png) |
| 2026-12-09 | bury7 | Air in PyCharm (Junie agent, GPT-6.2 Astra, high effort) | Review `feat/backend` against `main` | Loaded the code-review and requesting-code-review skills, split the review across three subagents, and probed leads with temporary synthetic API tests: the gold curve publishes the all-games mean next to win and loss means, the API cache sorts repeated filter values, the demo keeps a saved password when the API address changes. The session stalled after 1 h before posting its notes | Leads checked by hand; the gold-curve one is real (next row) | session in Air |
| 2026-12-09 | bury7 | Junie in Air (GPT-6.2 Astra) | Fix the gold-curve leak the Air review found | Test-first on synthetic rows: recovered the exact -400 lead of a lone loss and of a lone win, then hid both split means unless 2 wins and 2 losses reach the minute, added a leak-scan rule, bumped `EXPORT_VERSION` to 9. 3 min 21 s, 1.0M tokens, 44 tool calls. Re-export: 7,395 of 8,327 minute splits still shown | Kept | `1c5bdd0`, [result](img/2026-12-09-junie-gold-leak-fix.png), [stats](img/2026-12-09-junie-gold-leak-stats.png) |
| 2026-12-09 | bury7 | PyCharm HTTP client | Run the API requests with their response tests | `backend/http/catalog.http` against the served app database: 30 of 30 response tests passed | Kept | [screenshot](img/2026-12-09-pycharm-http-client.png) |
| 2026-12-09 | bury7 | PyCharm debugger | Step through a live draft-board request | Debugged `lol-draft serve` (now a Python run configuration), sent the board request from the HTTP client, stopped at the route (`api/routes/draft.py:77`) and stepped into `build_board`, so the screenshots show only the request and the call stack; retaken after the second Air review flagged roster names in the first shots | Kept | [variables](img/2026-12-09-pycharm-debugger.png), [stack](img/2026-12-09-pycharm-debugger-stack.png) |
| 2026-12-09 | bury7 | Qodana (community Python linter, Docker) | Run PyCharm's inspections over the whole repo | 88 results: no new bug; the warnings were false positives (a `return` inside `with`, PEP 695 `type` aliases, dataclass-style classes) and are now excluded in `qodana.yaml`; the two real issues the IDE found earlier were already fixed by Junie | Kept | `qodana.yaml` |
| 2026-12-09 | bury7 | Junie CLI (headless) | Cut code comments to the why | Removed comments that restated the code across 54 files, 396 to 234 comment lines, kept `shortcut:` notes, pragmas and the export history; tests and prek pass. 239 model calls, about $0.73 | Kept; Claude Code compared every changed file's syntax tree before and after: no code changed | `e7ad358` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Bring `docs/backend-guide.md` in line with the code | Compared every statement with the code and fixed 13, each with the file:line that proves it (values-only API, `Rate` fields, Wilson bounds, CI, Docker); listed 3 stale lines elsewhere, which Claude Code fixed | Kept after spot checks | `b4ac879`, `bd4e5e8` |
| 2026-12-09 | Junie | Junie | Port export safety fixes | Added path guards and unique temporary export files test-first on synthetic data | Pending developer review | `backend/tests/integration/test_cli.py`, `backend/tests/integration/export/test_build.py` |
| 2026-12-09 | bury7 | Junie CLI (headless, separate worktree) | Port two export safety fixes from the VALORANT app | Given the VALORANT commits as patches: `ingest` refuses an output inside `backend/data/`, `export` refuses to overwrite its build, and the export temp file is unique and removed on failure; test-first, 309 tests and prek pass. 94 model calls, about $0.19 | Kept; the code matches the VALORANT version apart from the package | `5fb75b1`, `753e70e` |
| 2026-12-09 | bury7 | Air (Junie agent, then Junie Lite) | Second review of `feat/backend` against `origin/main` | A first run confirmed 41 leads with throwaway synthetic tests before its subagents stalled; Claude Code triaged them from the code (22 real bugs, 2 in the demo, the rest wrong tests or design choices). A Junie Lite rerun reproduced 14 more cases and posted review comments: one-game champion facts, the `evaluate` overwrite, the failed ingest, reversed feed events, unbounded API input, means without their own counts | Kept as the fix list | [review](img/2026-12-09-air-review.png) |
| 2026-12-09 | bury7 | Junie | Fix privacy, matchup-cutoff and query-cache regressions | Added synthetic regression tests; confirmed the original behavior fails and the fixes pass, regenerated the API contract and bumped `EXPORT_VERSION` once | Pending developer review | `d813ed1`, `81b1b0a`, `098e38d` |
| 2026-12-09 | Junie | Junie | Fix five privacy leaks from review | Reproduced each issue on synthetic data; fixed cross-window and matchup remainders, recency and role-slot floors, draft attribution, and non-game rate samples; bumped `EXPORT_VERSION` once | Pending developer review | `5bec650`, `69ad37c`, `c8314be`, `cec89da`, `8d01c63` |
| 2026-12-09 | Junie | Junie | Fix six backend review findings | Added synthetic regressions for draft sequencing, flex scoring, lane lookup, blank picks, evaluation timing and walk-forward role votes; regenerated the OpenAPI contract and bumped `EXPORT_VERSION` once | Pending developer review | `b89dead`, `fc78ca3`, `e9bd29a`, `95166bc`, `7fb4363`, `f41aa36`, `65b4a1d`; 332 backend tests and prek |
| 2026-12-10 | bury7 | Junie | Honor reversal markers in event types | Added a compressed synthetic-feed regression and read `!` from `type` when `action` is absent | Explicit `action` behavior kept; pending developer review | `backend/tests/integration/ingest/test_game.py` |
