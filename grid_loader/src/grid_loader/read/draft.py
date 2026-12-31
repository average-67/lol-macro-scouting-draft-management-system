from typing import TYPE_CHECKING

from grid_loader.read.models import DraftStep

if TYPE_CHECKING:
    from grid_loader.read.feed.events import GameFeed

FIRST, SECOND = "first", "second"
BANS = [("ban", FIRST), ("ban", SECOND)]
ORDER = [
    *BANS * 3,
    *(("pick", turn) for turn in (FIRST, SECOND, SECOND, FIRST, FIRST, SECOND)),
    *(("ban", turn) for turn in (SECOND, FIRST, SECOND, FIRST)),
    *(("pick", turn) for turn in (SECOND, FIRST, FIRST, SECOND)),
]


def draft_of(feed: GameFeed) -> dict[int, DraftStep]:
    actions = sorted(
        (
            int(a.get("sequenceNumber", i)),
            DraftStep(a.get("type"), a["drafter"]["id"], (a.get("draftable") or {}).get("name")),
        )
        for i, a in enumerate(feed.state.get("draftActions") or [], 1)
    )
    steps = [step for _, step in actions] or feed.draft
    return dict(enumerate(with_missed_bans(steps), 1))


def with_missed_bans(steps: list[DraftStep]) -> list[DraftStep]:
    first = next((step.team for step in steps if step.action == "pick"), None)
    others = {step.team for step in steps} - {first, None}
    if first is None or len(others) != 1 or len(steps) >= len(ORDER):
        return steps
    teams = {FIRST: first, SECOND: others.pop()}
    left = list(steps)
    found = []
    for action, turn in ORDER:
        if left and left[0][:2] == (action, teams[turn]):
            found.append(left.pop(0))
        elif action == "ban":
            found.append(DraftStep("ban", teams[turn], None))
        else:
            return steps
    return steps if left else found
