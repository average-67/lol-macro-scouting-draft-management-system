from pydantic import Field

from lol_draft.core.draft import Kind
from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role, WhyCode


class Why(Out):
    """One reason behind a listed champion: a code and the count it rests on."""

    code: WhyCode = Field(
        description="player_plays: `subject` plays it (rate: of their last games); "
        "enemy_answers: teams pick it into the enemy laner `subject` (rate: times); pair_with: "
        "picked beside the teammate `subject` (rate: times); team_picks_phase / team_bans_phase: "
        "the acting team picks or bans it in `phase` (rate: of its last 15 games); "
        "league_picks_role: the league picks it in the option's role (rate: of the latest 60 "
        "games); league_bans_phase: the league bans it in `phase`, any phase when null (rate: "
        "of the latest 60 games); team_banned_series: the acting team banned it earlier in the "
        "series (no rate); lane_edge: expected lane gold at 15:00 against the enemy laner "
        "`subject` (edge_gold, n meetings)."
    )
    subject: str | None = Field(
        default=None,
        description="The player, enemy champion or teammate the code names; null when none.",
    )
    phase: int | None = Field(
        default=None, description="Draft phase 1 or 2 for the phase codes; null otherwise."
    )
    rate: Share | None = Field(
        default=None,
        description="The count behind the reason (units games or times); null for "
        "team_banned_series.",
    )


class Option(Out):
    """One champion in a draft list: a plain sum of counted rates, not a fitted model.

    How often the real ban or pick was in the lists shown is the `ban_in_list` and `pick_in_list`
    rows of /api/accuracy.
    """

    champion: str = Field(description="Champion name.")
    role: Role | None = Field(
        description="Picks: the role it would fill. Bans: the enemy role whose player wants it "
        "most. Null when no role applies."
    )
    why: list[Why] = Field(
        description="The reasons behind it (player, lane answer, teammate pair, team habit, "
        "league), each with its count; no ordering by strength."
    )
    count: int = Field(
        description="The headline count: `count` of `total` is the rate of the first reason "
        "that has one (games or times), so a list row reads as x of n."
    )
    total: int = Field(description="The sample of the headline count; see `count`.")
    flex: list[Role] = Field(
        default=[],
        description="Other roles the league plays it in (20%+ of its recent league picks).",
    )


# the same lists are the forecast on their turn and the options on ours
class StepOptions(Out):
    """The lists for one draft step: up to 5 per open role for a pick, 5 for a ban."""

    team: str = Field(description="Slug of the team acting at this step.")
    kind: Kind = Field(description="pick or ban.")
    phase: int = Field(description="Draft phase, 1 (steps 1-12) or 2 (steps 13-20).")
    seq: int = Field(description="Step of the 20-step draft order, 1 to 20.")
    options: list[Option] = Field(
        description="Pick: per open role in `role_order`, up to 5 options, best first. Ban: up "
        "to 5 options, best first."
    )
    role_order: list[Role] = Field(
        default=[],
        description="Pick: open roles, the one this team filled most often at this step in "
        "its last 15 games first. Empty for a ban.",
    )
