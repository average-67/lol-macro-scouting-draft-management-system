from typing import TYPE_CHECKING, NamedTuple

from sqlalchemy import select

from lol_draft.core.errors import NotFound
from lol_draft.core.part import WHOLE, Part, slice_of, slice_params
from lol_draft.dao.app_schema import answers, manifest
from lol_draft.schemas.enums import ErrorCode, Feature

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
        # a phase wins over a part when both are given
        return cls(team, window, opponent or "", slice_of(part, phase))

    # a team's replay of one series: in no window
    @classmethod
    def for_series(cls, team: str, series: str) -> AnswerKey:
        return cls(team, "", "", slice_of(series=series))

    def cuts(self) -> dict[str, str]:
        return self._asdict()


# the answers that have no team, window, opponent or slice
WHOLE_KEY = AnswerKey("", "")


# the answers of one team in no window, such as its filters
def team_key(team: str) -> AnswerKey:
    return AnswerKey(team, "")


# the features built from the in-game detail (objectives, wards, vision, gold), which result-only
# games lack
DETAIL_FEATURES = frozenset(
    {
        Feature.objectives,
        Feature.economy,
        Feature.items,
        Feature.maps_wards,
        Feature.maps_kills,
        Feature.maps_deaths,
    }
)


class AnswerDao:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    # the stored payload, or None
    def find(self, feature: Feature, key: AnswerKey) -> object:
        where = [
            answers.c.feature == feature,
            *(answers.c[k] == v for k, v in key.cuts().items()),
        ]
        with self.engine.connect() as db:
            return db.execute(select(answers.c.payload).where(*where)).scalar_one_or_none()

    # the payload; a miss is a 404 that names every cut the key carries, so the client can drop it
    def read(self, feature: Feature, key: AnswerKey) -> object:
        found = self.find(feature, key)
        if found is not None:
            return found
        params = {**slice_params(key.slice), "opponent": key.opponent}
        params = {k: v for k, v in params.items() if v}
        if self._no_detail(feature, key):
            raise NotFound(
                ErrorCode.no_round_detail,
                team=key.team,
                window=key.window,
                feature=feature,
                **params,
            )
        raise NotFound(ErrorCode.no_games_in_window, team=key.team, window=key.window, **params)

    # the team has games in the window (its players answer is stored) but no objectives answer:
    # every game of the window is result-only
    def _no_detail(self, feature: Feature, key: AnswerKey) -> bool:
        if feature not in DETAIL_FEATURES:
            return False
        whole = AnswerKey(key.team, key.window)
        return (
            self.find(Feature.players, whole) is not None
            and self.find(Feature.objectives, whole) is None
        )

    def teams_with(self, feature: Feature) -> frozenset[str]:
        query = select(answers.c.team).where(answers.c.feature == feature).distinct()
        with self.engine.connect() as db:
            return frozenset(db.execute(query).scalars())

    # every stored answer of one feature, team and window: (opponent, slice, payload)
    def of_window(self, feature: Feature, team: str, window: str) -> list[tuple[str, str, object]]:
        a = answers.c
        query = (
            select(a.opponent, a.slice, a.payload)
            .where(a.feature == feature, a.team == team, a.window == window)
            .order_by(a.opponent, a.slice)
        )
        with self.engine.connect() as db:
            return [(o, s, p) for o, s, p in db.execute(query)]

    def manifest(self, key: str) -> object:
        query = select(manifest.c.value).where(manifest.c.key == key)
        with self.engine.connect() as db:
            return db.execute(query).scalar_one_or_none()
