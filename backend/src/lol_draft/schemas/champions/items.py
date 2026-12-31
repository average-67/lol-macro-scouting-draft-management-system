from pydantic import Field

from lol_draft.core.numbers.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role
from lol_draft.schemas.window import Windowed


class Item(Out):
    """An item, with the id of its Data Dragon image."""

    item: str = Field(description='Item name as the game spells it, e.g. "Trinity Force".')
    icon: int = Field(
        description="Data Dragon item id, e.g. 3078: the file name of img/item/{icon}.png."
    )


class ItemCount(Item):
    """An item with its count."""

    rate: Share = Field(description="count = games it is counted in; total = the base named.")


class ItemPair(Out):
    """The first two finished items of a game, in either order."""

    items: list[Item] = Field(
        description="The two items, by name; `first_items` says which came first."
    )
    rate: Share = Field(
        description="count = games that began with these two; total = games with two or "
        "more finished items."
    )


class RuneSeen(Out):
    """A small rune that left an item in the inventory."""

    rune: str = Field(description="Magical Footwear, Biscuit Delivery or Triple Tonic.")
    seen: Share = Field(
        description="count = games the rune's item was in the inventory; total = the player's "
        "games. A lower bound: a game can end before the item arrives."
    )


class LaterItem(ItemCount):
    """An item bought second, third or fourth."""

    place: int = Field(description="2, 3 or 4: which finished item of the game it was.")
    clock_s: float | None = Field(
        description="Median game clock (seconds) of the purchase; null under 2 games."
    )


class PlayerItems(Out):
    """What one player builds in one role: a record, beside the league in the role."""

    role: Role = Field(description="The role.")
    name: str = Field(description="Player name as the data gives it.")
    first_item_clock_s: float | None = Field(
        description="Median game clock (seconds) of the first finished item bought (1,500 gold or "
        "more, builds into nothing), over the games with one; null under 2 such games."
    )
    league_first_item_clock_s: float | None = Field(
        description="The same over the players in the role in the same leagues' games the team did "
        "not play; null under 2 such games."
    )
    first_item_games: Share = Field(
        description="count = games with a finished item; total = the player's games in the role "
        "with in-game detail."
    )
    first_item_by_12: Share = Field(
        description="count = games with the first finished item bought by 12:00; total = the "
        "player's games in the role with in-game detail, also those with no finished item."
    )
    league_first_item_by_12: Share = Field(
        description="The same over the players in the role in the same leagues' games the team did "
        "not play, also games with no finished item."
    )
    first_items: list[ItemCount] = Field(
        description="First finished items, most games first (ties by name), top 3; total = games "
        "with a finished item."
    )
    first_two: list[ItemPair] = Field(
        description="First two finished items, most games first (ties by name), top 3."
    )
    later: list[LaterItem] = Field(
        description="The second, third and fourth finished item: per place the top 3, most games "
        "first (ties by name); total = games with that many finished items."
    )
    boots: list[ItemCount] = Field(
        description="The first upgraded boots bought, most games first (ties by name), top 3; "
        "total = games with such boots."
    )
    runes: list[RuneSeen] = Field(
        description="The small runes seen, most games first; the data has no runes, so any other "
        "rune is unknown."
    )


class ItemsOut(Windowed):
    """What each player builds first, and when."""

    players: list[PlayerItems] = Field(
        description="One per player and role, top to support, most games first (ties by name)."
    )
