# The export holds every answer as dicts until it is written: 35k answers, over 4 GB when each
# rate and each name is its own object. Equal rates and equal strings are one object here. Safe
# because the passes replace a rate (`container[key] = hidden_rate(...)`), never edit one.

from typing import Any

_RATES: dict[tuple[Any, ...], dict[str, Any]] = {}
_TEXT: dict[str, str] = {}


def shared(value: Any) -> Any:  # noqa: ANN401
    if isinstance(value, dict):
        out = {k: shared(v) for k, v in value.items()}
        flat = not any(isinstance(v, dict | list) for v in out.values())
        if flat and {"x", "n", "unit"} <= out.keys():
            return _RATES.setdefault(tuple(out.items()), out)
        return out
    if isinstance(value, list):
        return [shared(v) for v in value]
    if isinstance(value, str):
        return _TEXT.setdefault(value, value)
    return value
