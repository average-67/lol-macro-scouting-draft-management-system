# Review guidelines

Check every change against the `AGENTS.md` files. Flag:

- GRID data, data extracts, notebook output or `.cache/` files in the change.
- SQL outside `backend/src/lol_draft/dao/`, or a DAO opening its own database connection.
- API responses that state a tendency without its sample size (`x/n games`).
- Tests that read the real data repo instead of synthetic data.
- Changed API models or routes without a regenerated `contract/openapi.json`.
- Riot art, logos, sounds or other protected assets beyond Data Dragon champion icons and the map image; Riot-style product UI or branding that implies official affiliation.
- Text that is not in English.

List real problems first, each with the file, the line and a suggested fix. Keep the review short.
