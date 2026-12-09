import re
import unicodedata


# a team or event name as a key: lower case, ASCII, hyphens ("Leviatán" -> "leviatan")
def slug(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")
