from dataclasses import replace
from typing import TYPE_CHECKING

from lol_draft.core.draft import ROLES
from lol_draft.core.samples import x_of_n
from lol_draft.schemas.enums import WhyCode
from lol_draft.services.draft.scoring import Drafter, Sureness, sureness
from support.drafts import OURS, THEIRS, THEM, US, counts, draft, lineup, situation

if TYPE_CHECKING:
    from lol_draft.services.draft.situation import Situation


def picks(d: Drafter, s: Situation) -> dict[str, list]:
    return d.pick_lists(s)[0]


def test_pick_lists_lead_with_the_players_own_champion() -> None:
    lists = picks(Drafter(counts()), situation("pick"))
    assert list(lists) == list(ROLES)
    assert {role: rows[0].champion for role, rows in lists.items()} == OURS
    top = lists["top"][0]
    assert top.why[0].code == WhyCode.player_plays
    assert top.why[0].subject == "us top"
    assert top.why[0].rate is not None
    assert x_of_n(top.why[0].rate) == "6/6"


def test_options_run_role_by_role_in_the_teams_slot_order() -> None:
    options = Drafter(counts()).options(situation("pick"))
    assert options[0].role == "top"
    assert {o.role for o in options} == set(ROLES)
    assert len(Drafter(counts()).options(situation("ban"))) == 5


def test_gone_champions_are_never_listed() -> None:
    gone = frozenset({"Aatrox", "Gnar"})
    lists = picks(Drafter(counts()), situation("pick", gone=gone))
    assert not {o.champion for rows in lists.values() for o in rows} & gone


def test_filled_roles_get_no_list_and_answers_follow_the_enemy_laner() -> None:
    c = counts()
    # league history: a team picked Jayce into Gnar once (Gnar's side picked first)
    extra = draft("g9", THEIRS, {**OURS, "top": "Jayce"}, ["Zed"])
    c.add(extra, lineup(THEIRS, {**OURS, "top": "Jayce"}))
    s = situation("pick", picked={US: [("Vi", "jungle")], THEM: [("Gnar", "top")]})
    lists = picks(Drafter(c), s)
    assert "jungle" not in lists
    top = {o.champion: o for o in lists["top"]}
    assert "Jayce" in top
    assert any(w.code == WhyCode.enemy_answers and w.subject == "Gnar" for w in top["Jayce"].why)


def test_bans_aim_at_their_open_roles_and_carry_reasons() -> None:
    d = Drafter(counts())
    bans = {o.champion: o for o in d.bans(situation("ban"), shown=8)}
    assert set(THEIRS.values()) <= set(bans)  # their five, beside the three banned every game
    assert all(bans[c].role for c in THEIRS.values())
    later = d.bans(situation("ban", phase=2, picked={US: [], THEM: [("Gnar", "top")]}))
    assert "top" not in {o.role for o in later}


def test_team_ban_habit_and_series_bans_count() -> None:
    d = Drafter(counts())
    s = situation("ban", series_bans={US: frozenset({"Nami"}), THEM: frozenset()})
    shown = {o.champion: o for o in d.bans(s, shown=20)}
    habit = [w for w in shown["Zed"].why if w.code == WhyCode.team_bans_phase]
    assert habit
    assert habit[0].phase == 1
    assert WhyCode.team_banned_series in {w.code for w in shown["Nami"].why}


def test_the_ban_of_the_same_turn_last_game_rises() -> None:
    d = Drafter(counts())
    s = situation("ban", series_bans={US: frozenset({"Nami", "Kayn"}), THEM: frozenset()})
    before, after = ({c: p for p, c in d.ranked(x)} for x in (s, replace(s, same_turn="Nami")))
    assert after["Nami"] > before["Nami"]
    assert after["Kayn"] < before["Kayn"]


def test_bans_follow_the_games_the_team_was_the_same_side_to_ban() -> None:
    c = counts(1)
    for i in range(8):  # US bans first with Olaf in turn, second with Varus
        first = draft(f"a{i}", OURS, THEIRS, ["Olaf"])
        second = draft(f"b{i}", THEIRS, OURS, ["Varus"])
        for a in second:
            a["team"] = THEM if a["team"] == US else US
        c.add(first, lineup())
        c.add(second, lineup())
    d = Drafter(c)
    s = situation("ban")
    assert d.ranked(s)[0][1] == "Olaf"
    assert d.ranked(replace(s, seq=2))[0][1] == "Varus"


def test_role_order_follows_the_teams_slot_habit() -> None:
    d = Drafter(counts())
    s = situation("pick")
    assert d.role_order(s, list(ROLES))[0] == "top"  # our first pick (step 7) was top in 6/6


def test_a_teammate_already_picked_brings_its_usual_partner() -> None:
    s = situation("pick", picked={US: [("Jinx", "bot")], THEM: []})
    support = {o.champion: o for o in picks(Drafter(counts()), s)["support"]}
    assert any(w.code == WhyCode.pair_with and w.subject == "Jinx" for w in support["Nami"].why)


def test_a_champion_played_in_two_roles_is_marked_flex() -> None:
    c = counts()
    for i in range(3):  # the league plays Gnar mid in 3 of 9 games
        modified = {**OURS, "mid": "Gnar"}
        c.add(draft(f"f{i}", modified, THEIRS, ["Zed"]), lineup(modified, THEIRS))
    d = Drafter(c)
    roles, flex = d.roles("Gnar")
    assert flex
    assert [(r.role, r.rate.count, r.rate.total) for r in roles][:2] == [
        ("top", 9, 12),
        ("mid", 3, 12),
    ]
    assert not d.roles("Aatrox")[1]


def test_pick_roles_keep_only_the_roles_the_team_has_open() -> None:
    c = counts()
    for i in range(3):
        modified = {**OURS, "mid": "Gnar"}
        c.add(draft(f"f{i}", modified, THEIRS, ["Zed"]), lineup(modified, THEIRS))
    d = Drafter(c)
    s = situation("pick")
    assert {r.role for r in d.roles("Gnar", s)[0]} == {"top", "mid"}
    filled = replace(s, picked={**s.picked, US: [("Ahri", "mid")]})
    assert [r.role for r in d.roles("Gnar", filled)[0]] == ["top"]
    assert d.roles("Gnar", filled)[1]


def test_a_champion_the_league_bans_rises_in_its_main_role_with_the_reason() -> None:
    c = counts()
    modified = {**THEIRS, "top": "Riven"}
    c.add(draft("r0", OURS, modified, ["Zed"]), lineup(OURS, modified))
    for i in range(4):  # banned in 4 of 11 games, picked only at top
        c.add(draft(f"r{i + 1}", OURS, THEIRS, ["Riven", "Zed"]), lineup())
    top = {o.champion: o for o in picks(Drafter(c), situation("pick"))["top"]}
    assert "Riven" in top
    reasons = [w for w in top["Riven"].why if w.code == WhyCode.league_bans_phase]
    assert reasons
    assert reasons[0].phase is None
    assert reasons[0].rate is not None
    assert x_of_n(reasons[0].rate) == "4/11"
    assert c.presence().get("mid", {}).get("Riven") is None


def test_sureness_is_scored_by_the_weight_the_top_5_hold() -> None:
    assert sureness(0.95, 1) == Sureness.sure
    assert sureness(0.5, 1) == Sureness.open
    assert sureness(0.85, 1) is None
    assert sureness(0.85, 2) == Sureness.sure


def test_an_option_reads_as_x_of_n_from_its_first_counted_reason() -> None:
    options = Drafter(counts()).options(situation("pick"))
    top = next(o for o in options if o.role == "top")
    assert top.why[0].rate is not None
    assert top.rate == top.why[0].rate
    bans = Drafter(counts()).options(situation("ban"))
    assert all(o.rate.total > 0 for o in bans)


def test_first_picks_take_each_champion_once_over_all_roles() -> None:
    first = Drafter(counts()).first_picks(situation("pick"))
    assert len(first) == 5
    assert len({o.champion for o in first}) == 5
    assert len(set(OURS.values()) & {o.champion for o in first}) >= 4


def test_first_picks_keep_a_flex_champion_at_its_best_rank() -> None:
    c = counts()
    modified = {**OURS, "top": "Gnar", "mid": "Aatrox"}
    c.add(draft("f0", modified, THEIRS, ["Zed"]), lineup(modified, THEIRS))
    first = Drafter(c).first_picks(situation("pick"))
    assert [o.role for o in first if o.champion == "Aatrox"] == ["top"]


def test_the_chances_of_a_step_add_up_and_fall() -> None:
    d = Drafter(counts())
    for ranked in (d.ranked(situation("ban")), d.ranked(situation("pick"), "top")):
        chances = [p for p, _ in ranked]
        assert abs(sum(chances) - 1) < 1e-9
        assert chances == sorted(chances, reverse=True)


def test_a_ban_names_what_it_was_counted_from() -> None:
    d = Drafter(counts())
    s = replace(situation("ban"), phase=1)
    why = {o.champion: [(w.code, x_of_n(w.rate)) for w in o.why if w.rate] for o in d.bans(s, 9)}
    assert (WhyCode.team_banned_versus, "6/6") in why["Yone"]
    assert (WhyCode.banned_against_us, "6/6") in why["Yone"]
    assert why["Gnar"][0] == (WhyCode.in_player_pool, "6/6")
    later = d.bans(replace(s, phase=2), 9)
    assert not {WhyCode.team_banned_versus} & {w.code for o in later for w in o.why}


def test_a_pick_with_one_reason_says_when_its_player_never_played_it() -> None:
    lists = picks(Drafter(counts()), situation("pick"))
    shown = [o for rows in lists.values() for o in rows]
    never = [
        o
        for o in shown
        if any(w.code == WhyCode.player_plays and w.rate and not w.rate.count for w in o.why)
    ]
    assert never
    assert all(len(o.why) == 2 for o in never)
