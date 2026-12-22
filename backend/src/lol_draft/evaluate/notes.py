from lol_draft.core.evidence import Evidence


# the evidence of a test from the 95% span of its gain: held out only when all of it is above 0
def evidence_of(span: tuple[float, float] | None, held: Evidence = Evidence.repeats) -> Evidence:
    if span is None:
        return Evidence.untested
    return held if span[0] > 0 else Evidence.history
