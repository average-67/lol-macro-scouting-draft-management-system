# Plan

How we build it, derived from `docs/requirements.md`. Junie drafts the approach and phases; we review them in a pull request.

## Key choices

- **Stack.** Python 3.15 with uv, FastAPI, one DuckDB file in `.cache/` (no Parquet) and Polars (no pandas); a React frontend that generates its API client from `contract/openapi.json`. One language per side, one dataframe library, and no database server.
- **Hosted demo.** One container on a free host: FastAPI serves the API and the built frontend, with aggregated tables only, never raw GRID data. The rules ask for a demo link for websites; README keeps the local run steps.

## Approach

Build around a coach's pre-match workflow: choose an opponent and relevant patch or recent-game window, inspect their draft tendencies and supporting macro context, then prepare a multi-game draft. Keep the MVP focused on reliable historical evidence and a usable Fearless Draft board; add recommendations and live draft estimates only after the underlying data and validation are in place.

Start ingestion from `lol/series.csv` and the GRID metadata CSVs. Include only games with `session_valid = True`, preserve IDs as strings, and use `game_number`, rosters, and draft actions to represent each game and series correctly. Read feeds only for the in-game context needed by the product, stream compressed files, merge partial `seriesState` updates into the latest full state, and account for reversal events. The data has no ward events or player roles, so macro context will focus on available jungle and objective activity rather than claim to measure warding or role-specific behavior.

Keep database writes in ingestion and SQL in the DAO layer; pass Polars DataFrames between processing steps. Services implement analysis and draft rules, Pydantic schemas define API responses, and routes expose those services. Generate the frontend API client from the backend's OpenAPI contract. Tests use synthetic GRID-shaped fixtures, never the licensed data repository.

Every displayed statistic, recommendation, and prediction must show its supporting game sample (`x/n games`). Treat recommendations as evidence-backed comparisons, not causal claims. Validate any live win-probability model on held-out historical games and show no estimate when evidence is insufficient. Keep the licensed source data and anything derived from it out of commits and public artifacts; the hosted demo may contain aggregated results only.

## Phases

### 1. MVP — opponent scouting and draft preparation

Deliver a working local coach workflow for historical opponent draft tendencies, a multi-game Fearless Draft organizer, and supporting macro context from available jungle and objective events. Include simple, explainable C9-specific pick/ban suggestions from opponent tendencies and available C9 results; reserve comparative counter-strategy insights and live win-rate estimates for the next phase. The MVP answers recurring-pick and Fearless Game 3–5 questions with traceable historical data and visible sample sizes.

**Requirements covered:** Core Capabilities — Draft Tendency Analysis & Recommendations, Modular Draft Organizer (Fearless Draft ready), and Supporting Macro Context; What Judges Look For — useful draft preparation and answers to opponent tendency / Fearless Draft questions. Also applies Data & Resources and the GRID, sample-size, and asset constraints in `AGENTS.md`.

### 2. Next-level — actionable insights and live draft impact

Add transparent, data-backed counter-strategy insights and a live draft win-rate estimate that updates as picks and bans change. Clearly distinguish observed historical results from model estimates, expose sample sizes, and withhold estimates when validation or evidence is inadequate.

**Requirements covered:** Taking it to the next level — Data-backed "How to Win" insights and Live draft win-rate impact; What Judges Look For — methodology that answers coach questions with credible evidence.

### 3. Release and submission readiness

Package the API and frontend for the hosted demo, verify the public coach workflow with aggregated results only, and prepare clear run, methodology, and submission materials. Keep the demo available through judging and make the project's JetBrains-tool use and evidence easy to assess.

**Requirements covered:** What to Submit — public source repository, open-source license, working project/demo, feature and tool description, methodology, and short public demo video; Judging Criteria — working implementation, coherent design, impact, idea, and presentation.
