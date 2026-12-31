from lol_draft.core.numbers.evidence import Evidence


def evidence_of(span: tuple[float, float] | None, held: Evidence = Evidence.repeats) -> Evidence:
    if span is None:
        return Evidence.untested
    return held if span[0] > 0 else Evidence.history
