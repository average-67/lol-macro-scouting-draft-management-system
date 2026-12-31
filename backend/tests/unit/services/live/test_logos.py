from lol_draft.services.live.logos import Logos


def test_a_team_has_the_address_of_each_logo_on_the_logo_host() -> None:
    logos = Logos("https://logos.example")
    assert logos.of("brion") == {
        "logo": "https://logos.example/brion.avif",
        "logo_dark": "https://logos.example/brion.dark.avif",
    }
    assert logos.of("nobody") == {"logo": None, "logo_dark": None}


def test_without_a_logo_host_no_team_has_one() -> None:
    assert Logos().of("brion") == {"logo": None, "logo_dark": None}
