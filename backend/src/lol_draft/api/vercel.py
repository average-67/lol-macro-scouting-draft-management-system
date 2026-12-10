# Vercel's entrypoint is configured in backend/pyproject.toml.
from lol_draft.api.app import create_app
from lol_draft.core.settings import Settings

app = create_app(Settings.from_env())
