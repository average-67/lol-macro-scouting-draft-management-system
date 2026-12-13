from typing import Any

from lol_draft.core.evidence import Rate
from lol_draft.core.floor import MIN_GAMES, one_game
from lol_draft.export.leak.remainders import LISTS, combos


def hidden_rate(unit: str) -> dict[str, Any]:
    return Rate(x=0, n=0, unit=unit, hidden=True).model_dump(mode="json")


# a rate over one game is that game; it becomes a hidden 0 of 0. A record whose games leave one
# for its hidden blue or red games gives that game away by subtraction: its parts go too.
def no_single_games(value: object) -> object:
    if isinstance(value, dict):
        if {"x", "n", "unit"} <= value.keys():
            samples = value.get("_game_samples")
            if one_game(value["n"]) or (samples is not None and one_game(samples)):
                return hidden_rate(value["unit"])
            return {k: no_single_games(v) for k, v in value.items() if k != "_game_samples"}
        sides = ("blue", "red")
        if {"games", *sides} <= value.keys():
            shown = sum(0 if one_game(value[k]["n"]) else value[k]["n"] for k in sides)
            if one_game(value["games"]["n"] - shown):
                value = {**value, **{k: hidden_rate(value[k]["unit"]) for k in sides}}
        return {k: no_single_games(v) for k, v in value.items()}
    if isinstance(value, list):
        return [no_single_games(v) for v in value if not one_game_line(v)]
    return value


# a player's line over one game (an int count, no rate to hide) is left out
def one_game_line(item: object) -> bool:
    if not isinstance(item, dict) or not {"role", "name"} <= item.keys():
        return False
    games = item.get("games")
    return isinstance(games, int) and one_game(games)


def hide_wins(body: dict[str, Any], won: str) -> None:
    for name in LISTS:
        for c in combos(body, name):
            c[won] = hidden_rate(c[won]["unit"])


def event_answer_to_drop(season: str, answers: dict[str, tuple[int, dict[str, Any]]]) -> str | None:
    total = answers[season][0]
    events = [
        (w, n)
        for w, (n, _) in answers.items()
        if w != season and w.rsplit("-", 1)[-1] == season and n >= MIN_GAMES
    ]
    if one_game(total - sum(n for _, n in events)) and events:
        return min(events, key=lambda event: (event[1], event[0]))[0]
    return None
