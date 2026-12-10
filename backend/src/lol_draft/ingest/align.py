from lol_draft.core.draft import ORDER

type Action = tuple[str, str | None, str | None]  # kind, team, champion


# GRID omits missed bans; insert champion-less bans only when the actions fit the draft order.
def align(actions: list[Action]) -> list[Action]:
    first_pick = next((team for kind, team, _ in actions if kind == "pick"), None)
    others = {team for _, team, _ in actions if team not in {first_pick, None}}
    if first_pick is None or len(others) != 1 or len(actions) >= len(ORDER):
        return actions
    teams = {"A": first_pick, "B": others.pop()}
    aligned: list[Action] = []
    remaining = iter(actions)
    upcoming = next(remaining, None)
    for step in ORDER:
        team = teams[step.slot]
        if upcoming is not None and upcoming[:2] == (step.kind, team):
            aligned.append(upcoming)
            upcoming = next(remaining, None)
        elif step.kind == "ban":
            aligned.append(("ban", team, None))
        else:
            return actions
    return aligned if upcoming is None else actions
