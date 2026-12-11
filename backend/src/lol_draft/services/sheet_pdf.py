from pathlib import Path
from typing import TYPE_CHECKING

from fpdf import FPDF

from lol_draft.core.stats import x_of_n
from lol_draft.core.windows import window_label

if TYPE_CHECKING:
    from lol_draft.core.evidence import Rate
    from lol_draft.schemas.draft_habits import ChampionCount
    from lol_draft.schemas.sheet import SheetOut

FONTS = Path(__file__).parents[1] / "assets"
LEGAL = (
    "lol-draft isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot "
    "Games or anyone officially involved in producing or managing Riot Games properties. Riot "
    "Games, and all associated properties are trademarks or registered trademarks of Riot "
    "Games, Inc. Champion names are used as identifiers. Data: GRID."
)
TOP = 5


def rate_text(rate: Rate) -> str:
    # a hidden rate stays hidden: never a number, never recomputed
    if rate.hidden:
        return "hidden"
    if not rate.n:
        return "no data"
    return f"{x_of_n(rate)} (few games)" if rate.thin else x_of_n(rate)


def champions_text(champions: list[ChampionCount], top: int = TOP) -> str:
    if not champions:
        return "none"
    return ", ".join(f"{c.champion} {rate_text(c.rate)}" for c in champions[:top])


def takeaways(sheet: SheetOut) -> list[str]:
    out: list[str] = []
    for role, picks in sheet.priority_by_role.items():
        if picks and not picks[0].rate.hidden:
            out.append(f"Most picked {role}: {picks[0].champion}, {rate_text(picks[0].rate)}.")
            break
    for label, rows in (("first ban", sheet.first_bans), ("first pick", sheet.first_picks)):
        if rows and not rows[0].rate.hidden:
            out.append(f"Most common {label}: {rows[0].champion}, {rate_text(rows[0].rate)}.")
    if sheet.bans_on_us:
        b = sheet.bans_on_us[0]
        out.append(f"Their most frequent ban against us: {b.champion}, {rate_text(b.rate)}.")
    thin = [p.name for p in sheet.players if p.thin]
    if thin:
        out.append(f"Few games in this window: {', '.join(thin)}. Treat their pools as a lead.")
    return out[:5]


class SheetPdf(FPDF):
    def __init__(self) -> None:
        super().__init__(format="A4")
        self.add_font("DejaVu", "", str(FONTS / "DejaVuSans.ttf"))
        self.add_font("DejaVu", "B", str(FONTS / "DejaVuSans-Bold.ttf"))
        self.set_auto_page_break(auto=True, margin=22)
        self.set_margins(14, 12, 14)
        self.add_page()

    def footer(self) -> None:
        self.set_y(-20)
        self.set_font("DejaVu", "", 6)
        self.multi_cell(0, 3, LEGAL, align="L")

    def heading(self, text: str) -> None:
        self.ln(2)
        self.set_font("DejaVu", "B", 10)
        self.multi_cell(0, 6, text, new_x="LMARGIN", new_y="NEXT")

    def grid(
        self, header: tuple[str, ...], rows: list[tuple[str, ...]], widths: tuple[int, ...]
    ) -> None:
        self.set_font("DejaVu", "", 8)
        with self.table(col_widths=widths, line_height=4.5, text_align="LEFT") as t:
            for cells in (header, *rows):
                row = t.row()
                for c in cells:
                    row.cell(c)


def render(sheet: SheetOut, team: str, opponent: str, window: str, data_cut: str) -> bytes:
    pdf = SheetPdf()
    pdf.set_font("DejaVu", "B", 15)
    pdf.multi_cell(0, 8, f"{team} vs {opponent}", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("DejaVu", "", 9)
    pdf.multi_cell(
        0,
        5,
        f"Window: {window_label(window)}. Data up to: {data_cut}.",
        new_x="LMARGIN",
        new_y="NEXT",
    )

    pdf.heading("Takeaways")
    pdf.set_font("DejaVu", "", 9)
    for line in takeaways(sheet) or ["Not enough games to say more."]:
        pdf.multi_cell(0, 5, f"- {line}", new_x="LMARGIN", new_y="NEXT")

    pdf.heading("Lineup")
    pdf.grid(
        ("Role", "Player", "Games", "Main champions"),
        [
            (
                p.role or "-",
                p.name,
                rate_text(p.games),
                ", ".join(f"{c.champion} {rate_text(c.games)}" for c in p.champions[:3]) or "none",
            )
            for p in sheet.players
        ],
        (16, 38, 28, 100),
    )

    pdf.heading("Most picked champions by role")
    pdf.grid(
        ("Role", "Champions picked"),
        [(role, champions_text(picks)) for role, picks in sheet.priority_by_role.items()],
        (16, 166),
    )

    pdf.heading("First bans and first picks")
    pdf.grid(
        ("Phase", "Champions"),
        [
            ("First bans", champions_text(sheet.first_bans)),
            ("First picks", champions_text(sheet.first_picks)),
        ],
        (26, 156),
    )

    pdf.heading(f"Their bans against us ({opponent})")
    pdf.grid(
        ("Champion", "Against us", "Against others"),
        [(b.champion, rate_text(b.rate), rate_text(b.others)) for b in sheet.bans_on_us]
        or [("none", "-", "-")],
        (60, 61, 61),
    )

    pdf.heading("Fearless series, main champions by game")
    pdf.grid(
        ("Game", "Champions"),
        [
            (f"Game {g.game_number}", champions_text(g.champions, 4))
            for g in sheet.fearless_tracker
            if any(c.rate.n for c in g.champions[:4])
        ],
        (16, 166),
    )
    return bytes(pdf.output())
