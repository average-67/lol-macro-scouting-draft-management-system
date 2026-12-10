# Changelog

Generated from the commit history with [git-cliff](https://git-cliff.org): `uvx git-cliff -o CHANGELOG.md`.

## Unreleased

### Features

- **frontend:** Init vite react app (#1)
- **ingest:** Build GRID ingestion pipeline (with Claude Code) (with Junie)
- **storage:** Add DuckDB data access (with Claude Code) (with Junie)
- **core:** Add shared draft analysis primitives (with Claude Code) (with Junie)
- **schemas:** Define coaching API models (with Claude Code) (with Junie)
- **draft:** Add draft engine (with Claude Code) (with Junie)
- **services:** Add team scouting analyses (with Claude Code) (with Junie)
- **api:** Expose coaching endpoints and contract (with Claude Code) (with Junie)
- **cli:** Add export and evaluation workflows (with Claude Code) (with Junie)

### Fixes

- **backend:** Count scouted teams in health (with Junie)
- **backend:** Declare direct starlette dependency (with Junie)
- **economy:** Hide both gold splits when either is below the privacy floor (with Junie)
- **cli:** Refuse outputs that would ship raw data or overwrite the build database (with Junie)
- **export:** Unique temp file removed on failure (with Junie)
- **draft-habits:** No lift beside a rate hidden for one game (with Junie)
- **matchup:** Exact win-rate gap at the 15-point cutoff (with Junie)
- **api:** Cache key keeps the order of repeated query values (with Junie)
- **export:** One-game remainders across season and event windows (with Junie)
- **matchup:** No one-game remainder in the side by game number (with Junie)
- **counters:** No one-game recency bucket or role slot (with Junie)
- **draft:** One game is one game when two players share a role (with Junie)
- **export:** Hide a rate whose whole sample is one game, whatever its unit (with Junie)
- **draft-habits:** First pick, slots and ban order by sequence (with Junie)
- **draft:** Flex champions keep their best first-pick rank (with Junie)
- **lanes:** Unknown champion is 404 with an explicit role (with Junie)
- **rules:** A blank champion is not a pick (with Junie)
- **evaluation:** Unknown seasons, short ban lists and tied start times (with Junie)
- **roles:** Vote without future games (with Junie)
- **rules:** Publish champion minimum length in OpenAPI (with Junie)
- **ingest:** A ! in the event type marks a reversal (with Junie)
- **ingest:** Undo exactly the reversed event (with Junie)
- **ingest:** Sample positions from the merged state (with Junie)
- **storage:** A failed ingest keeps the previous build (with Junie)
- **api:** Every entry point refuses a stale export (with Junie)
- **export:** A one-game patch or event is dropped, not fatal (with Junie)
- **demo:** Best-of-1 ends the series; a window change keeps it (with Junie)
- **champions:** Champion facts carry their games and respect the floor. (with Junie)
- **schemas:** Split and league means carry their own counts. (with Junie)
- **cli:** Evaluate refuses to overwrite the build. (with Junie)
- **export:** One-game teams dropped; event slugs never collide (with Junie)
- **api:** Validate game1 holder against teams (with Junie)
- **api:** Bound draft game and action lists (with Junie)
- **api:** Cap request body size (with Junie)
- **api:** Trust forwarded IP only from Vercel (with Junie)
- **api:** Structure plain OPTIONS errors (with Junie)
- **api:** Truncate validation field paths (with Junie)
- **ingest:** A reversal with a later clock undoes its event. (with Junie)
- **champions:** Rare champions keep their role. (with Junie)
- **export:** Filter values follow the floor in writer and leak scan. (with Junie)
- **demo:** The saved password stays with its API origin. (with Junie)

### Docs

- **project:** Add project guidance and phased roadmap (#2) (with Junie) (with Junie) (with Junie) (with Junie) (with Junie) (with Junie) (with Junie)
- **plan:** Research record, new plan and task list (#3) (with Junie) (with Junie) (with Junie) (with Junie) (with Junie)
- Document backend and agent workflows (with Claude Code) (with Junie)
- **jetbrains:** DataGrip cross-check that found the team count; review Junie's two fixes (with Claude Code)
- **jetbrains:** DataGrip after the re-export; Air review session (with Claude Code)
- **jetbrains:** Junie's gold-curve fix and the HTTP client run (with Claude Code)
- **jetbrains:** PyCharm debugger on a live draft-board request (with Claude Code)
- **showcase:** AI_SHOWCASE.md, what each agent and JetBrains tool did, with evidence (with Claude Code)
- **backend:** Bring the backend guide in line with the code (with Junie)
- The last stale lines Junie listed after the guide fix (with Claude Code)
- **jetbrains:** Log Junie's comment cut, guide, merge and DataGrip sessions (with Claude Code)
- **jetbrains:** Junie's port of the VALORANT export safety fixes (with Claude Code)
- **jetbrains:** The second Air review of the backend branch (with Claude Code)
- **img:** Debugger screenshots retaken at the request boundary, no roster names (with Claude Code)
- **jetbrains:** Log privacy fixes (with Junie)
- **jetbrains:** Log backend review fixes (with Junie)
- **backend:** Shared files and licence pointer. (with Junie)
- **evaluation:** Regenerated after the evaluation fixes (with Claude Code)
- **decisions:** Macro verdicts as section 5, remainders in section 4; the study moves to the research archive (with Claude Code)
- **jetbrains:** Tools table, review findings and fixes, batch log rows; showcase on the second review (with Claude Code)
- **showcase:** Corrections from Junie Lite's fact-check (with Claude Code)
- **jetbrains:** Log the showcase fact-check (with Claude Code)

### Code quality

- **backend:** Add shared support and end-to-end coverage (with Claude Code) (with Junie)
- **backend:** Cut comments to the why (with Junie)
- **http:** HTTP client checks of the documented error codes (with Claude Code)
- **api:** Keep unknown-team draft fixture valid (with Junie)
- **draft:** Equal start times never see each other (with Junie)
- **api:** Give replay champions enough support (with Junie)
- **api:** Keep body-limit 413 in the contract (with Junie)
- **api:** Settings and rate limit match the VALORANT backend. (with Junie)

### Tooling

- Initial repo structure
- Configure backend builds and CI (with Claude Code) (with Junie)
- **tooling:** Add demo and local run configurations (with Claude Code) (with Junie)
- **datagrip:** Read-only app database source and cross-check queries (with Claude Code)
- **pycharm:** CLI run configurations as Python module runs (with Claude Code)
- **qodana:** PyCharm inspections as a Qodana run, false positives excluded (with Claude Code)
- **qodana:** Run the Qodana scan on pull requests and main, results in Qodana Cloud (with Claude Code)
