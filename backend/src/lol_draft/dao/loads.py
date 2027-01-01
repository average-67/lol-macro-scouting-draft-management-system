import logging
from typing import TYPE_CHECKING, NamedTuple

from pydantic import ValidationError
from sqlalchemy import select

from lol_draft.dao import tables as t
from lol_draft.schemas.checks.evaluation import Evaluation

if TYPE_CHECKING:
    from sqlalchemy import Engine


class Version(NamedTuple):
    load: int | None
    evaluation: int | None


log = logging.getLogger("lol_draft")


def latest_version(engine: Engine) -> Version:
    with engine.connect() as db:
        return Version(*db.execute(select(t.versions)).one())


def read_evaluation(engine: Engine) -> Evaluation | None:
    c = t.evaluations.c
    with engine.connect() as db:
        found = db.execute(select(c.result).order_by(c.id.desc()).limit(1)).scalar_one_or_none()
    if found is None:
        return None
    try:
        return Evaluation.model_validate(found)
    except ValidationError:
        log.warning("the stored evaluation is of another version: run `lol-draft evaluate`")
        return None


def save_evaluation(engine: Engine, evaluation: Evaluation) -> None:
    result = evaluation.model_dump(mode="json")
    with engine.begin() as db:
        db.execute(t.evaluations.insert().values(result=result))
