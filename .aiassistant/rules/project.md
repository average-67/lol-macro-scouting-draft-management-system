# Project rules

Full guide: `AGENTS.md`.

- GRID data is licensed for this hackathon only. Never commit or upload the GRID files or republish raw event streams, per-event tables, per-round native positions or GRID IDs; per-game summaries (result, picks and bans, objective counts and times as one history row) are allowed; results, statistics, drafts, single-game counts, replays and match history may appear in the hosted demo. Tests use synthetic data.
- Use Riot's game content, never Riot's client: Data Dragon (LoL) and the VALORANT Public Content Catalog images are allowed, with Riot's legal notice in the app, at most one splash image per screen. No Riot, game, league or other teams' logos (Cloud9 and JetBrains names and marks are fine when not presented as owned or endorsed), no Riot fonts, no client chrome or Riot sounds, nothing that implies official affiliation. Use game/entity names only as accurate, descriptive identifiers, not project branding.
- Every number shown to coaches carries its sample size (`x/n games`).
- Only `backend/src/lol_draft/dao/` talks to DuckDB. Routes call services; services call DAOs.
- `contract/openapi.json` is generated. Never edit it by hand.
- English only.
- Coordinate frontend-specific project decisions with its developer; follow the existing app patterns.
