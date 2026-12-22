from pydantic import Field

from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role, StepKind, WhyCode


class Why(Out):
    """One reason behind a listed champion: a code and the count it rests on."""

    code: WhyCode = Field(
        description="player_plays: `subject` plays it (rate: of their last games); "
        "in_player_pool: the same for a ban, the enemy player "
        "`subject` plays it; banned_against_us: the enemy "
        "was banned it in phase 1 (rate: times, of its games); league_priority: the league bans "
        "it in `phase` (rate: of the latest 60 games); "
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


class RoleCount(Out):
    """How often the league plays a champion in one role."""

    role: Role = Field(description="Role.")
    rate: Share = Field(
        description="count = picks of the champion in this role in the league window; total = its "
        "picks in any role."
    )


class After(Out):
    """One champion of a list the team's own habit gives."""

    champion: str = Field(description="Champion name.")
    rate: Share = Field(
        description="count = games of the team's current event it picked it in that spot; total = "
        "games of the event the spot came up in."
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
    rate: Share = Field(
        description="The headline count: the `rate` of the first reason that has one (games or "
        "times); 0 of 0 when none has."
    )
    roles: list[RoleCount] = Field(
        default=[],
        description="The roles the league plays it in, most picks first. Picks: only the roles "
        "the team still has open. A record, not a tested call.",
    )
    flex: bool = Field(
        default=False,
        description="More than one role holds over 10% of the champion's league picks.",
    )
    in_pool_of: str | None = Field(
        default=None,
        description="Pick: the player of the option's role if the champion is in his pool (decayed "
        "score of his games, half-life 20, at least 1.5: the pool `instead_in_list` in "
        "/api/accuracy tests). Ban: the enemy player whose pool it is in, the option's role first. "
        "Null when it is in no pool.",
    )


# the same lists are the forecast on their turn and the options on ours
class StepOptions(Out):
    """The lists for one draft step: up to 5 per open role for a pick, 5 for a ban."""

    team: str = Field(description="Slug of the team acting at this step.")
    kind: StepKind = Field(description="pick or ban.")
    phase: int = Field(description="Draft phase, 1 (steps 1-12) or 2 (steps 13-20).")
    step: int = Field(description="Step of the 20-step draft order, 1 to 20.")
    options: list[Option] = Field(
        description="Pick: per open role in `role_order`, up to 5 options, best first. Ban: up "
        "to 5 options, best first."
    )
    after_pick: list[After] = Field(
        default=[],
        description="Pick: up to 5 names the team picked right after the enemy's last pick was "
        "the one now, then the league's, then the team's and the league's usual picks; none "
        "before an enemy pick. Beside `options`, never reordering it.",
    )
    after_action: list[After] = Field(
        default=[],
        description="Pick: the same list for the previous draft action of either team and kind "
        "(a ban or a pick); none at the first step.",
    )
    role_order: list[Role] = Field(
        default=[],
        description="Pick: open roles, the one this team filled most often at this step in "
        "its last 15 games first. Empty for a ban.",
    )
