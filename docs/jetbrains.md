# JetBrains tools

How we used JetBrains tools, with evidence. The Tools table becomes the Tooling Explanation on Devpost; the Log becomes `AI_SHOWCASE.md` for the Best AI-Powered Workflow Story bonus prize.

## Tools

| Tool | Used for | Highlights |
| -- | -- | -- |
| PyCharm | backend |  |
| DataGrip (or PyCharm's database tools) | exploring the DuckDB cache |  |
| WebStorm | frontend |  |
| JetBrains Air | agent tasks and agentic code review |  |
| Junie | coding agent |  |
| AI Assistant | chat, inline help and commit messages |  |

Highlights link to the best Log rows, pull requests or screenshots.

## Evidence in this repository

| Where | What it shows |
| -- | -- |
| `.idea/` | shared run configurations, inspection profiles and data sources |
| `.air/review/review-prompt.md` | the checklist for Air code review |
| `.junie/rules/project.md` | Junie rules: commit and pull request attribution, tasks, this Log |
| `.aiassistant/rules/` | AI Assistant project rules |
| `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md` | guidelines that Junie and Air agents follow |
| `docs/plan.md`, `docs/tasks.md` | the spec-driven workflow JetBrains recommends for Junie |
| Commits | `git log --grep "Co-authored-by: Junie"` and `git log --grep "Assisted-by:"` |
| Pull requests | the JetBrains tools ticked in each description |
| `CHANGELOG.md` | the assisting tool next to each change |
| `docs/img/` | screenshots, named `YYYY-MM-DD-tool-topic.png` |

## Log

One row per notable session, newest at the bottom. Keep cells short; details belong in the pull request.

| Date | Who | Tool | Task | What it did | Kept or changed | Evidence |
| -- | -- | -- | -- | -- | -- | -- |
| 2026-11-29 | Junie | Junie | Draft implementation plan and task phases | Read project guidance and requirements; filled the approach and three requirement-mapped phases, created checkable phase tasks with checkpoints | Kept existing stack and hosted-demo choices; added MVP, next-level, and release phases | `docs/plan.md`, `docs/tasks.md` |
| 2026-11-29 | Junie | Junie | Clarify Riot IP and asset rules | Checked Riot's General Policies and aligned asset guidance with this coach-facing analytics tool | Pending developer review | [requirements](requirements.md), [AGENTS.md](../AGENTS.md), [tasks](tasks.md) |
| 2026-11-29 | Junie | Junie | Review project setup and prepare planning PR | Reviewed documentation and tooling changes and fetched latest `main` | Kept the phased scope; left frontend-specific guidance to the other developer; pending developer review | `docs/plan.md`, `docs/tasks.md` |
