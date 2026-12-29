# draft rows built in code for the drafter's tests: two teams, the same picks every game
from datetime import UTC, datetime

from lol_draft.core.draft import ORDER, ROLES, Kind
from lol_draft.services.draft.counts import Counts
from lol_draft.services.draft.situation import Seat, Situation

US, THEM = "us", "them"
START = datetime(2026, 1, 1, tzinfo=UTC)
OURS = dict(zip(ROLES, ["Aatrox", "Vi", "Ahri", "Jinx", "Nami"], strict=True))
THEIRS = dict(zip(ROLES, ["Gnar", "Sejuani", "Syndra", "Xayah", "Rakan"], strict=True))


# a full draft: US is team A (bans first); picks fill roles in ROLES order
def draft(game: str, ours: dict[str, str], theirs: dict[str, str], bans: list[str]) -> list[dict]:
    a_picks, b_picks = list(ours.items()), list(theirs.items())
    out = []
    for step in ORDER:
        team = US if step.slot == "A" else THEM
        row: dict[str, object] = {"game": game, "seq": step.seq, "kind": step.kind}
        row |= {"team": team, "phase": step.phase, "started_at": START}
        if step.kind == "ban":
            row |= {"champion": bans[step.seq % len(bans)], "role": None}
        else:
            role, champion = (a_picks if team == US else b_picks).pop(0)
            row |= {"champion": champion, "role": role}
        out.append(row)
    return out


def lineup(
    ours: dict[str, str] = OURS, theirs: dict[str, str] = THEIRS
) -> dict[tuple[str, str], str]:
    return {
        (team, champion): f"{team}-{role}"
        for team, picks in ((US, ours), (THEM, theirs))
        for role, champion in picks.items()
    }


def seats() -> dict[str, dict[str, Seat]]:
    return {t: {r: Seat(f"{t}-{r}", f"{t} {r}") for r in ROLES} for t in (US, THEM)}


def counts(games: int = 6) -> Counts:
    c = Counts()
    for i in range(games):
        c.add(draft(f"g{i}", OURS, THEIRS, ["Zed", "Yone", "Kayn"]), lineup())
    return c


def situation(
    kind: Kind,
    phase: int = 1,
    gone: frozenset[str] = frozenset(),
    picked: dict[str, list[tuple[str, str | None]]] | None = None,
    series_bans: dict[str, frozenset[str]] | None = None,
) -> Situation:
    return Situation(
        team=US,
        opponent=THEM,
        kind=kind,
        phase=phase,
        seq=7 if kind == "pick" else 1,
        gone=gone,
        picked=picked or {US: [], THEM: []},
        lineups=seats(),
        series_bans=series_bans or {},
    )
