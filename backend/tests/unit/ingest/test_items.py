# Invented events through `GameState`, one test per rule of the item, ultimate and inhibitor rows.

from typing import TYPE_CHECKING

from lol_draft.ingest import items
from lol_draft.ingest.event_rows import event_rows
from lol_draft.ingest.game import GameState
from lol_draft.ingest.rows import Inhibitor

if TYPE_CHECKING:
    from lol_draft.ingest.event_rows import Row
    from lol_draft.ingest.stream import Json


class Feed:
    def __init__(self, champion: str = "Ahri") -> None:
        self.state = GameState("g")
        self.champion = champion

    def full(self, t: int, *held: str) -> Feed:
        inventory = {"items": [{"id": f"id {n}", "name": n, "quantity": 1} for n in held]}
        player = {"id": "p", "character": {"name": self.champion}, "inventory": inventory}
        teams = [{"id": "t", "players": [player]}]
        self.state.absorb({"clock": {"currentSeconds": t}, "teams": teams}, full=True)
        return self

    def event(self, t: int, etype: str, target: Json, *, team: bool = False) -> Feed:
        self.state.absorb({"clock": {"currentSeconds": t}}, full=False)
        actor = {"type": "player", "id": "p", "state": {"teamId": "t"}}
        if team:
            actor = {"type": "team", "id": "t", "state": {}}
        self.state.apply(
            {"type": etype, "action": etype.split("-")[1], "actor": actor, "target": target}
        )
        return self

    # like GRID, only a purchase names its item
    def item(self, t: int, action: str, name: str) -> Feed:
        named = {"name": name} if action == "purchased" else {}
        return self.event(t, f"player-{action}-item", {"id": f"id {name}", "state": named})

    def press(self, *clocks: int) -> Feed:
        for t in clocks:
            self.event(t, "player-used-ability", {"id": "r", "state": {"name": "ahri-r"}})
        return self

    def rows(self) -> dict[str, list[Row]]:
        return event_rows([self.state.result()], {"g"})

    def trades(self) -> list[tuple[int, str, str]]:
        return [(r["t"], r["kind"], r["item"]) for r in self.rows()["item_trades"]]

    def held(self) -> dict[str, Row]:
        return {r["item"]: r for r in self.rows()["items_held"]}


def test_an_undone_purchase_is_no_purchase() -> None:
    feed = Feed().full(0).item(60, "purchased", "Dagger").item(70, "purchased", "Dagger")
    assert feed.item(75, "!purchased", "Dagger").trades() == [(60, "bought", "Dagger")]


def test_a_sale_keeps_the_purchase_and_the_item_is_not_held_at_the_end() -> None:
    feed = Feed().full(0).item(60, "purchased", "Cull").full(300, "Cull").item(600, "sold", "Cull")
    feed.full(900)
    assert feed.trades() == [(60, "bought", "Cull"), (600, "sold", "Cull")]
    assert feed.held()["Cull"]["at_end"] is False


def test_an_undone_sale_is_no_sale() -> None:
    feed = Feed().full(0).item(60, "purchased", "Cull").item(600, "sold", "Cull")
    assert feed.item(605, "!sold", "Cull").trades() == [(60, "bought", "Cull")]


def test_a_part_is_gone_at_the_end_and_the_finished_item_has_its_purchase_clock() -> None:
    feed = Feed().full(0).item(300, "purchased", "Needlessly Large Rod")
    feed.item(900, "purchased", "Rabadon's Deathcap").full(1800, "Rabadon's Deathcap")
    held = feed.held()
    assert not held["Needlessly Large Rod"]["at_end"]
    cap = held["Rabadon's Deathcap"]
    assert (cap["first_t"], cap["at_end"], cap["bought"]) == (900, True, True)
    assert (cap["item_id"], cap["item_kind"]) == ("3089", "finished")


def test_an_item_that_turned_into_another_was_not_bought() -> None:
    feed = Feed().full(0).item(900, "purchased", "Manamune").full(1500, "Muramana")
    held = feed.held()
    assert (held["Manamune"]["at_end"], held["Manamune"]["bought"]) == (False, True)
    assert (held["Muramana"]["at_end"], held["Muramana"]["bought"]) == (True, False)
    assert held["Muramana"]["item_kind"] == "finished"


def test_the_catalog_tells_finished_items_boots_and_the_rest_apart() -> None:
    known = items.catalog()
    kinds = {
        "Infinity Edge": "finished",
        "Whispering Circlet": "finished",  # turns into another by itself
        "Seeker's Armguard": None,
        "Bloodsong": None,  # support quest item
        "Boots": None,
        "Plated Steelcaps": "boots",
        "Gunmetal Greaves": "boots",
    }
    assert {name: known[name]["kind"] for name in kinds} == kinds
    assert items.facts(known, "Mid Lane Quest")["item_id"] is None


def test_a_quest_item_names_the_role() -> None:
    names = {
        "Top Lane Quest": "top",
        "Unleashed Teleport": "top",
        "Unleashed Teleport (Top Lane Quest Reward)": "top",
        "Jungle Quest Reward": "jungle",
        "Mid Lane Quest": "mid",
        "Bot Lane Quest": "bot",
        "Support Quest": "support",
        "Bloodsong": None,
    }
    assert {n: items.quest_role(n) for n in names} == names
    assert Feed().full(300, "Mid Lane Quest").held()["Mid Lane Quest"]["quest_role"] == "mid"


# used up between two full states: only the loss shows it
def test_an_item_from_a_rune_is_seen_in_a_loss_too() -> None:
    feed = Feed().full(0)
    feed.state.items["id Elixir of Force"] = "Elixir of Force"
    elixir = feed.item(500, "lost", "Elixir of Force").held()["Elixir of Force"]
    assert (elixir["rune"], elixir["first_t"]) == ("Triple Tonic", 500)
    assert (elixir["bought"], elixir["at_end"]) == (False, False)


def test_a_recast_is_the_same_ultimate() -> None:
    feed = Feed().full(0).press(600, 603, 615, 630, 700)
    assert [r["t"] for r in feed.rows()["ultimates"]] == [600, 700]


def test_only_the_ultimate_counts() -> None:
    feed = Feed().full(0)
    feed.event(600, "player-used-ability", {"id": "q", "state": {"name": "ahri-q"}})
    assert feed.rows()["ultimates"] == []


def test_a_champion_that_changes_form_has_no_ultimates() -> None:
    assert Feed("Jayce").full(0).press(600, 700).rows()["ultimates"] == []


def test_an_inhibitor_falls_returns_and_falls_again() -> None:
    mid = {"id": "red-inhibitor-mid"}
    feed = Feed().full(0).event(1500, "team-destroyed-fortifier", mid, team=True)
    feed.event(1500, "player-destroyed-fortifier", mid)
    feed.event(1501, "game-respawned-fortifier", mid)  # too soon to be one
    feed.event(1798, "game-respawned-fortifier", mid)
    feed.event(1900, "player-destroyed-fortifier", mid)
    assert feed.state.result().inhibitors == [
        Inhibitor(1500, "mid", "t", "p", 1798),
        Inhibitor(1900, "mid", "t", "p", None),
    ]
