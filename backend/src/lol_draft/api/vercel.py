# Vercel's entrypoint (`[tool.vercel]` in backend/pyproject.toml): a module-level `app` over the
# app database deployed with it, the same app `lol-draft serve` runs
from lol_draft.api.app import create_app
from lol_draft.core.settings import Settings

app = create_app(Settings.from_env())
