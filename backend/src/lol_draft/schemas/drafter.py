from pydantic import Field

from lol_draft.core.draft import Kind
from lol_draft.core.evidence import Share
from lol_draft.schemas.base import Out
from lol_draft.schemas.enums import Role, Sureness, WhyCode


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
        "team_banned_series and lane_edge.",
    )
    edge_gold: int | None = Field(
        default=None,
        description="lane_edge only: expected lane gold lead at 15:00, negative when behind.",
    )
    n: int | None = Field(
        default=None, description="lane_edge only: meetings of the two champions in the role."
    )


class After(Out):
    """One champion of a list the team's own habit gives: it picked it `count` of `total` games."""

    champion: str = Field(description="Champion name.")
    count: int = Field(description="Games of the team's current event it picked it in that spot.")
    total: int = Field(description="Games of the team's current event the spot came up in.")


class Option(Out):
    """One champion in a draft list: a plain sum of counted rates, not a fitted model.

    `test` is draft_lists: how often the real ban or pick was in the lists shown, in later games.
    """

    champion: str = Field(description="Champion name.")
    role: Role | None = Field(
        description="Picks: the role it would fill. Bans: the enemy role whose player wants it "
        "most. Null when no role applies."
    )
    sure: Sureness | None = Field(
        default=None,
        description='Picks: "sure" when the top 5 of its role list hold 74%+ of the list\'s '
        'score, "open" under 60%; null in between and for bans.',
    )
    why: list[Why] = Field(
        description="The reasons behind it (player, lane answer, teammate pair, team habit, "
        "league), each with its count; no ordering by strength."
    )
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
