from collections import Counter
from dataclasses import replace

from lol_draft.core.draft import ROLES
from lol_draft.core.evidence import Share
from lol_draft.core.samples import x_of_n
from lol_draft.schemas.enums import WhyCode
from lol_draft.services.draft.scoring import Drafter, Sureness, sureness
from lol_draft.services.draft.situation import Seat, Situation
from support.drafts import OURS, THEIRS, THEM, US, counts, draft, lineup, situation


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
    s = situation("ban", series_bans={US: frozenset({"Teemo"}), THEM: frozenset()})
    shown = {o.champion: o for o in d.bans(s, shown=20)}
    habit = [w for w in shown["Zed"].why if w.code == WhyCode.team_bans_phase]
    assert habit
    assert habit[0].phase == 1
    assert "Teemo" in shown
    assert shown["Teemo"].why[0].code == WhyCode.team_banned_series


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
    assert [(r.role, r.count, r.total) for r in roles][:2] == [("top", 9, 12), ("mid", 3, 12)]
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
    assert sureness(0.8) == Sureness.sure
    assert sureness(0.5) == Sureness.open
    assert sureness(0.65) is None


def test_an_option_reads_as_x_of_n_from_its_first_counted_reason() -> None:
    options = Drafter(counts()).options(situation("pick"))
    top = next(o for o in options if o.role == "top")
    assert top.why[0].rate is not None
    assert (top.count, top.total) == (top.why[0].rate.count, top.why[0].rate.total)
    bans = Drafter(counts()).options(situation("ban"))
    assert all(o.total > 0 for o in bans)


def test_first_picks_take_each_champion_once_over_all_roles() -> None:
    first = Drafter(counts()).first_picks(situation("pick"))
    assert len(first) == 5
    assert len({o.champion for o in first}) == 5
    assert set(OURS.values()) == {o.champion for o in first}


# a plain in-memory DraftCounts: one player who always plays Ahri mid, a league that picks Syndra
class FakeCounts:
    def games(self) -> int:
        return 10

    def role_meta(self) -> dict[str, Counter[str]]:
        return {"mid": Counter({"Syndra": 10})}

    def presence(self) -> dict[str, dict[str, float]]:
        return {}

    def league_bans(self, phase: int) -> Counter[str]:
        return Counter({"Zed": 4}) if phase == 1 else Counter()

    def player_rates(self, player: str | None, role: str, gone: frozenset[str]) -> dict[str, float]:
        rates = {"Ahri": 0.8, "Syndra": 0.2} if player == "p-mid" and role == "mid" else {}
        return {c: r for c, r in rates.items() if c not in gone}

    def shown_games(self, player: str, champion: str) -> Share:
        x = 9 if (player, champion) == ("p-mid", "Ahri") else 0
        return Share(count=x, total=10)

    def team_picks_in(self, team: str, phase: int) -> tuple[Counter[tuple[str, str | None]], int]:
        del team, phase
        return Counter(), 0

    def team_bans_in(self, team: str, phase: int) -> tuple[Counter[str], int]:
        del team, phase
        return Counter(), 0

    def bans_against(self, team: str, phase: int) -> tuple[Counter[str], int]:
        del team, phase
        return Counter(), 0

    def versus_bans(self, team: str, opponent: str, phase: int) -> tuple[Counter[str], int]:
        del team, opponent, phase
        return Counter(), 0

    def recent_bans(self, team: str, phase: int) -> dict[str, float]:
        del team, phase
        return {}

    def slots_at(self, team: str, seq: int) -> Counter[str | None]:
        del team, seq
        return Counter({"mid": 3})

    def answers(self, role: str, enemy: str) -> Counter[str]:
        del role, enemy
        return Counter()

    def pairs(self, mate: str) -> Counter[tuple[str, str | None]]:
        del mate
        return Counter()


class FlexCounts(FakeCounts):
    def player_rates(self, player: str | None, role: str, gone: frozenset[str]) -> dict[str, float]:
        del player, gone
        return {
            "top": {"Gnar": 0.9, "Aatrox": 0.8},
            "mid": {"Gnar": 0.1, "Ahri": 0.05},
        }.get(role, {})


def test_first_picks_keep_a_flex_champion_at_its_best_rank() -> None:
    first = Drafter(FlexCounts()).first_picks(situation("pick"))

    assert first[0].champion == "Gnar"
    assert first[0].role == "top"


def test_scoring_with_fake_counts() -> None:
    lineups = {US: {"mid": Seat("p-mid", "Mid")}, THEM: {"mid": Seat("p-mid", "Mid")}}
    s = Situation(US, THEM, "pick", 1, 7, frozenset(), {US: [], THEM: []}, lineups)
    d = Drafter(FakeCounts())
    options = d.options(s)
    assert [(o.role, o.champion) for o in options] == [("mid", "Ahri"), ("mid", "Syndra")]
    ahri = options[0]
    assert [(w.code, w.subject, w.rate) for w in ahri.why] == [
        (WhyCode.player_plays, "Mid", Share(count=9, total=10))
    ]
    assert options[1].why[0].code == WhyCode.league_picks_role
    bans = d.options(Situation(US, THEM, "ban", 1, 1, frozenset({"Ahri"}), {}, lineups))
    assert [o.champion for o in bans] == ["Syndra", "Zed"]
    zed = bans[1]
    assert zed.role is None
    assert [(w.code, w.phase) for w in zed.why] == [(WhyCode.league_priority, 1)]


class BannedAgainstCounts(FakeCounts):
    def bans_against(self, team: str, phase: int) -> tuple[Counter[str], int]:
        return (Counter({"Lux": 6}), 10) if (team, phase) == (THEM, 1) else (Counter(), 0)

    def versus_bans(self, team: str, opponent: str, phase: int) -> tuple[Counter[str], int]:
        found = (team, opponent, phase) == (US, THEM, 1)
        return (Counter({"Kayn": 2}), 2) if found else (Counter(), 0)

    def recent_bans(self, team: str, phase: int) -> dict[str, float]:
        return {"Zed": 0.9} if (team, phase) == (US, 1) else {}


def test_phase_one_bans_add_banned_against_head_to_head_and_recent_bans() -> None:
    lineups = {US: {"mid": Seat("p-mid", "Mid")}, THEM: {"mid": Seat("p-mid", "Mid")}}
    one = Situation(US, THEM, "ban", 1, 1, frozenset(), {}, lineups)
    two = replace(one, phase=2)
    d = Drafter(BannedAgainstCounts())
    options = d.options(one)
    assert [o.champion for o in options] == ["Ahri", "Zed", "Lux", "Kayn", "Syndra"]
    why = {o.champion: [(w.code, x_of_n(w.rate)) for w in o.why if w.rate] for o in options}
    assert (WhyCode.banned_against_us, "6/10") in why["Lux"]
    assert (WhyCode.team_banned_versus, "2/2") in why["Kayn"]
    phases = {w.code: w.phase for o in options for w in o.why}
    assert phases[WhyCode.banned_against_us] == 1
    assert phases[WhyCode.team_banned_versus] == 1
    plain = Drafter(FakeCounts()).options(two)
    assert [o.champion for o in d.options(two)] == [o.champion for o in plain]
