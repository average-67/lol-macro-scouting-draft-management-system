from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import select

from lol_draft.core.errors import NotFound
from lol_draft.core.part import WHOLE, Part
from lol_draft.dao.app_schema import answers, manifest, suppressed
from lol_draft.schemas.enums import ErrorCode

if TYPE_CHECKING:
    from sqlalchemy import Engine


# the answer's address: "" where it has no opponent or slice (app.duckdb `answers`)
class AnswerKey(NamedTuple):
    team: str
    window: str
    opponent: str = ""
    slice: str = ""

    @classmethod
    def of(
        cls,
        team: str,
        window: str,
        *,
        opponent: str | None = None,
        part: Part = WHOLE,
        phase: str | None = None,
    ) -> AnswerKey:
        return cls(team, window, opponent or "", phase_key(phase) if phase else part.key)


# the answers that have no team, window, opponent or slice
WHOLE_KEY = AnswerKey("", "")


def phase_key(phase: str) -> str:
    return f"phase:{phase}"


class AnswerDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    # the stored payload, or None
    def find(self, feature: str, key: AnswerKey) -> object:
        where = [
            answers.c.feature == feature,
            *(answers.c[k] == v for k, v in key._asdict().items()),
        ]
        with self.engine.connect() as db:
            return db.execute(select(answers.c.payload).where(*where)).scalar_one_or_none()

    # the payload; a miss is a 404 that names every cut the key carries, so the client can drop it
    def read(self, feature: str, key: AnswerKey) -> object:
        found = self.find(feature, key)
        if found is not None:
            return found
        kind, _, value = key.slice.partition(":")
        named = {
            "side": value if kind == "side" else None,
            "game_number": int(value) if kind == "game" else None,
            "opponent": key.opponent,
            "phase": value if kind == "phase" else None,
        }
        params = {k: v for k, v in named.items() if v}
        if self.below_floor(feature, key):
            raise NotFound(
                ErrorCode.below_privacy_floor,
                team=key.team,
                window=key.window,
                feature=feature,
                **params,
            )
        raise NotFound(ErrorCode.no_games_in_window, team=key.team, window=key.window, **params)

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
    def below_floor(self, feature: str, key: AnswerKey) -> bool:
        where = [suppressed.c.feature == feature]
        where += [suppressed.c[k] == v for k, v in key._asdict().items()]
        with self.engine.connect() as db:
            return db.execute(select(suppressed.c.feature).where(*where)).first() is not None

    def manifest(self, key: str) -> object:
        query = select(manifest.c.value).where(manifest.c.key == key)
        with self.engine.connect() as db:
            return db.execute(query).scalar_one_or_none()
