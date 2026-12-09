from lol_draft.core.windows import slug


def test_slug() -> None:
    assert slug("G2 Esports") == "g2-esports"
    assert slug("  Team  BDS! ") == "team-bds"
    assert slug("Leviatán") == "leviatan"
