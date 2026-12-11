# AI-powered workflow: a draft-prep tool for coaches

A coach preparing a best-of-five Fearless series needs the opponent's picks, bans, champion pools and map habits, each with the number of games behind it. We built that over the licensed GRID pro games. The licence forbids publishing any single game, so every number has to survive a privacy floor.

This file shows how the work was split between agents and JetBrains tools, what each one found, and what we learned. Claims link to a commit, a file or a screenshot in this repository; session figures (time, model calls, cost) are the tools' own reports. The session-by-session record is the Log in [docs/jetbrains.md](docs/jetbrains.md).

## Who did what

| Agent or tool | Role | Evidence |
| -- | -- | -- |
| Claude Code (not a JetBrains tool) | Tested ideas on the data; designed and built the backend test-first | `Assisted-by: Claude Code` trailers |
| Junie (PyCharm panel, Air, CLI) | Fixed its own tooling, fixed every confirmed finding test-first (Junie Lite for the second review), rebuilt the branch, trimmed the comments | `Co-authored-by: Junie` trailers, `/stats` screenshots |
| Air | Reviewed the whole backend branch twice with subagents and throwaway synthetic tests | [review](docs/img/2026-12-09-air-review.png), findings table in [docs/jetbrains.md](docs/jetbrains.md) |
| PyCharm | Inspections, run configurations, HTTP client, debugger | `.run/`, `backend/http/`, screenshots |
| DataGrip | Checked the API's numbers against the app database | `backend/sql/`, `.idea/dataSources.xml`, screenshots |
| Qodana | PyCharm's inspections over the backend, then on every pull request | `qodana.yaml`, `.github/workflows/code_quality.yml` |

Rule we kept: one agent builds, a different tool finds the problem, Junie fixes it test-first, and a person checks the diff.

## What we tried, what helped, what we learned

### 1. The formatter that broke the agent

- **Tried:** gave Junie project skills and commands in `.junie/`.
- **What happened:** our Markdown formatter turned their YAML frontmatter into plain headings, so Junie could not read its own skills.
- **Helped:** Junie found the cause, excluded the agent folders from the formatter, restored both files, and proved it with two identical formatter runs (1 min 18 s, 25 tool calls; folded into `fc9a3fa` when the branch was rebuilt).
- **Learned:** agent config is code. Lint it, and check that the agent can still read it.

![Junie fixes its frontmatter](docs/img/2026-12-09-junie-frontmatter-fix.png)

### 2. IDE checks that found real bugs

- **PyCharm inspection:** `starlette` was imported directly but never declared. Junie declared it (`84f7927`). Miss: its test only checks `pyproject.toml`, not behaviour.
- **DataGrip:** a read-only connection to the app database and three cross-check queries in `backend/sql/`. `health_vs_teams.sql` showed `/api/health` reporting 45 teams while `/api/teams` listed 44. Junie reproduced it on synthetic data and fixed it (`41e21d2`).
- **Learned:** querying the shipped database by hand finds bugs that unit tests on fixtures cannot, because fixtures agree with the code by construction.

![DataGrip before](docs/img/2026-12-09-datagrip-teams-before.png) ![DataGrip after](docs/img/2026-12-09-datagrip-teams-after.png)

### 3. Review loop: Air finds, Junie fixes

- **Tried:** Air reviewed `feat/backend` against `main` with our review skills, three subagents, and temporary synthetic tests to confirm each lead before reporting it.
- **Best finding:** the gold curve published the all-games mean next to the win and loss means. With one loss at a minute, subtraction gives back that game's exact gold lead: a privacy leak.
- **Helped:** Junie in Air reproduced the leak in a failing test, hid both split means unless both sides have 2+ games, added a leak-scan rule, and bumped the export version (`1c5bdd0`; 3 min 21 s, 44 tool calls). After re-export, 7,395 of 8,327 minute splits are still shown.
- **Learned:** a review agent that writes its own throwaway tests gives fewer false leads. We still checked each lead by hand before any fix.

![Junie fixes the gold leak](docs/img/2026-12-09-junie-gold-leak-fix.png)

### 4. Landing the branch

- **Tried:** the backend was built on a long local branch with working notes.
- **Helped:** Junie CLI rebuilt it as 12 area commits on `feat/backend` (`fc9a3fa` to `de6093e`), kept every tool's trailer, and proved an empty diff against the source branch (58 model calls, about $0.09).
- **Learned:** headless Junie with a narrow brief and a hard proof step ("the diff must be empty") is cheap and safe for mechanical git work.

### 5. Seeing it run in the IDE

- **HTTP client:** `backend/http/catalog.http` against the served database, with a response test on every request.
- **Debugger:** stopped at the draft-board route during a live request and stepped into `build_board`, showing the request and the call stack. The second Air review flagged roster names in our first debugger screenshots, so we retook them at the request boundary.
- **Qodana:** on the pull request, 40 new problems: 3 "unbound local" warnings (all false alarms from `:=` inside comprehensions and a loop variable) and 37 notices. Junie Lite fixed them without changing behaviour (`e062040`); tests may use private helpers and fake classes (`qodana.yaml`). The false positives from the first run (a `return` inside `with`, PEP 695 `type` aliases, dataclass-style classes) stay excluded.

![HTTP client](docs/img/2026-12-09-pycharm-http-client.png) ![Debugger](docs/img/2026-12-09-pycharm-debugger.png)

Before:

![Qodana on the pull request, before](docs/img/2026-12-10-qodana-pr-comment.png) ![Qodana Cloud, before](docs/img/2026-12-10-qodana-cloud.png)

After:

![Qodana on the pull request, after](docs/img/2026-12-10-qodana-pr-comment-after.png) ![Qodana Cloud, after](docs/img/2026-12-10-qodana-cloud-after.png)

### 6. Less noise in the code

Junie cut the backend's comments to the ones that explain why, from 396 lines to 234, changing no code (`e7ad358`). We checked this by comparing the syntax tree of every changed file before and after.

### 7. The second review, fixed by Junie Lite

- **Tried:** a second Air review wrote 41 failing synthetic tests, then its subagents stalled. We grouped them into 32 distinct findings and triaged each from the code: 22 real bugs, 2 in the demo, 8 wrong tests or design choices. A Junie Lite rerun reproduced 14 more.
- **Helped:** Junie Lite fixed them in a separate worktree in six batches, one test-first commit per finding (`edda66f` to `e96b3d0`, 44 commits): one-game remainders across windows, one-game champion facts and teams, feed reversals, a failed ingest that emptied the build, unbounded API input, a forgeable rate-limit address, and the demo password sent to another API origin. 359 tests pass; the export's leak scan is clean. [docs/jetbrains.md](docs/jetbrains.md) maps every finding to its commit.
- **Checked:** a Claude Code subagent reviewed 15 of the fixes and found three regressions in Junie's fixes: a reversal matched only at the same clock, rare champions lost their role, and a literal 1 instead of the floor constant. Batch 6 fixed all three test-first.
- **Learned:** the free model fixes well from a brief that names the file, the line and the failing case. Its fixes still need a second reader: three of the 15 fixes it reviewed were wrong in ways the tests it wrote could not see.
- **Same code in both apps:** the fixes that apply to the VALORANT app were ported both ways, so the shared plumbing (`api/errors.py`, `api/cache.py`, `core/evidence.py`, `core/settings.py`, the rate limit) is the same text in both repositories.

### 8. Where agents went wrong

- Planning with Junie (PR #3): "synthetic data" spread from the tests into the demo and video plan. Review caught six scope errors.
- One Junie test checked config instead of behaviour (item 2).
- An Air review stalled after an hour. We took its leads and verified them by hand.
- Three Junie Lite fixes were wrong in ways their own tests missed (item 7); a second review caught them.
- An agent committed a `frontend/node_modules` link from its worktree (PR #11); it broke the pre-push hook in every worktree until PR #20 removed it and widened the ignore rule.

### 9. A read-only review before every real export

- **Tried:** every branch of the last round (series-resampled ranges and hits per patch in the evaluation, the role accuracy report, the filter tests on every route, the final code-quality pass) got the same narrow read-only Junie Lite review before it was pushed, with the vendored Python skills in `.agents/skills/` for the last pass.
- **Helped:** it found four real defects that the branch's own tests missed: a per-patch row could rest on one game, a range drawn from one series looked precise, the role check paired two games across a game with no role, and a tie for a champion's usual role was settled by insertion order. Each became a failing test before the fix; the Log rows name the tests.
- **Learned:** the review pays off even where the export does not change: all four were in `docs/evaluation.md`, which tells coaches how far to trust the draft lists.

## Data rule

GRID data never left the machine. There are no transcripts, rows or IDs here, and the screenshots show team and champion or agent names and aggregates, never a single game's rows.
