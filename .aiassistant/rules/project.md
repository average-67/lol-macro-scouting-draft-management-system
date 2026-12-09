# Project rules

Full guide: `AGENTS.md`.

- GRID data is licensed for this hackathon only. Never commit, paste or upload it or anything built from it; only aggregated results may appear in the hosted demo. Tests use synthetic data.
- Use original product visuals and audio. Champion square icons and the map image from Data Dragon are allowed, with Riot's legal notice in the app; no other Riot art, logos, sounds or protected assets. Use game/entity names only as accurate, descriptive identifiers, not project branding.
- Every number shown to coaches carries its sample size (`x/n games`).
- Only `backend/src/lol_draft/dao/` talks to DuckDB. Routes call services; services call DAOs.
- `contract/openapi.json` is generated. Never edit it by hand.
- English only.
- Coordinate frontend-specific project decisions with its developer; follow the existing app patterns.
