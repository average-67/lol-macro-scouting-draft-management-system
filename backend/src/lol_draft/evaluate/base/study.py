from abc import ABC, abstractmethod
from typing import TYPE_CHECKING, ClassVar

from lol_draft.schemas.checks.evaluation import TestNote

if TYPE_CHECKING:
    from lol_draft.dao.store import Store


class Study[Result](ABC):
    name: ClassVar[str]
    hackathon_only: ClassVar[bool] = False

    @abstractmethod
    def run(self, store: Store) -> Result: ...


class NoteStudy(Study[list[TestNote]]):
    @abstractmethod
    def note(self, store: Store) -> TestNote: ...

    def run(self, store: Store) -> list[TestNote]:
        return [self.note(store)]
