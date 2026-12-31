from typing import TYPE_CHECKING

from sqlalchemy import select

from lol_draft.dao import tables as t

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


def records_equal(store: Store) -> list[bool]:
    return [equal for (equal,) in store.rows(select(t.record_checks.c.equal))]
