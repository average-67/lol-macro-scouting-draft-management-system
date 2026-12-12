from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.dao.app_schema import ANSWER_KEY, answers, manifest, suppressed

if TYPE_CHECKING:
    from sqlalchemy import Engine

KEY = ANSWER_KEY[1:]


class AnswerDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    # a key part left out or None is "", as the export stores it
    def get(self, feature: str, **key: str | None) -> object:
        if extra := set(key) - set(KEY):
            msg = f"not an answer key: {sorted(extra)}"
            raise TypeError(msg)
        where = [answers.c.feature == feature]
        where += [answers.c[k] == (key.get(k) or "") for k in KEY]
        with self.engine.connect() as db:
            return db.execute(select(answers.c.payload).where(*where)).scalar_one_or_none()

    # every stored answer of one feature, team and window: (opponent, slice, payload)
    def of_window(self, feature: str, team: str, window: str) -> list[tuple[str, str, object]]:
        a = answers.c
        query = (
            select(a.opponent, a.slice, a.payload)
            .where(a.feature == feature, a.team == team, a.window == window)
            .order_by(a.opponent, a.slice)
        )
        with self.engine.connect() as db:
            return [(o, s, p) for o, s, p in db.execute(query)]

    # True when the export left this key out because of the privacy floor
    def below_floor(self, feature: str, **key: str | None) -> bool:
        where = [suppressed.c.feature == feature]
        where += [suppressed.c[k] == (key.get(k) or "") for k in KEY]
        with self.engine.connect() as db:
            return db.execute(select(suppressed.c.feature).where(*where)).first() is not None

    def manifest(self, key: str) -> object:
        query = select(manifest.c.value).where(manifest.c.key == key)
        with self.engine.connect() as db:
            return db.execute(query).scalar_one_or_none()
