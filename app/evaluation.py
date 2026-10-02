"""Compare library outputs after inference, without a model-as-judge.

Deterministic tasks use typed equality (amounts allow half a cent). Natural
language checks report literal/citation evidence, not semantic correctness.
"""

import re
from decimal import Decimal
from typing import Any, Literal

CheckStatus = Literal["pass", "fail", "review"]
DETERMINISTIC_APPLICATIONS = {
    "support-desk", "shopping-cart", "expense-claims", "appointment-booking",
}
NATURAL_APPLICATIONS = {"travel-planner", "knowledge-base"}


def _check(field: str, expected: Any, actual: Any, status: CheckStatus, method: str) -> dict[str, Any]:
    return {"field": field, "expected": expected, "actual": actual, "status": status, "method": method}


def _literal_present(answer: str, phrase: str) -> bool:
    """Match case-insensitive literal words, not substrings such as 30 in 130."""
    normalized = " ".join(answer.casefold().split())
    literal = " ".join(phrase.casefold().split())
    return re.search(r"(?<!\w)" + re.escape(literal) + r"(?!\w)", normalized) is not None


def _citation_in_range(label: str, document_count: int) -> bool:
    """Bound digit length before conversion, including maliciously long labels."""
    significant = label.lstrip("0") or "0"
    return len(significant) <= len(str(document_count)) and 1 <= int(significant) <= document_count


def _deterministic_checks(expected: dict[str, Any], output: dict[str, Any]) -> list[dict[str, Any]]:
    checks = []
    for field in sorted(expected.keys() | output.keys()):
        wanted, actual = expected.get(field), output.get(field)
        if field not in expected or field not in output:
            checks.append(_check(field, wanted, actual, "fail", "exact_field_presence"))
            continue
        if field in {"total", "amount"}:
            numbers = type(wanted) in (int, float) and type(actual) in (int, float)
            equal = False
            if numbers:
                left, right = Decimal(str(wanted)), Decimal(str(actual))
                equal = left.is_finite() and right.is_finite() and abs(left - right) <= Decimal("0.005")
            method = "finite_numeric_absolute_tolerance_0.005_no_boolean_coercion"
        else:
            equal = type(wanted) is type(actual) and wanted == actual
            method = "exact_typed_equality"
        checks.append(_check(field, wanted, actual, "pass" if equal else "fail", method))
    if not checks:
        checks.append(_check("oracle", "nonempty expected fields", expected, "fail", "oracle_presence"))
    return checks


def _natural_checks(
    application_id: str, expected: dict[str, Any], output: dict[str, Any], case_input: dict[str, Any],
) -> list[dict[str, Any]]:
    answer = output.get("answer")
    if not isinstance(answer, str) or not answer.strip():
        return [_check("answer", "nonempty string", answer, "fail", "answer_structure")]
    checks = []
    citations = re.findall(r"\[([0-9]+)\]", answer)
    document_count = len(case_input.get("documents", []))
    if application_id == "knowledge-base" and citations:
        valid = all(_citation_in_range(label, document_count) for label in citations)
        checks.append(_check(
            "citation_indices", {"min": 1, "max": document_count}, citations,
            "pass" if valid else "fail", "one_based_supplied_document_range_only_not_support_verification",
        ))
    for field, wanted in expected.items():
        if field in {"must_include", "must_ask", "answer"}:
            phrases = [wanted] if field == "answer" else wanted
            for index, phrase in enumerate(phrases):
                present = _literal_present(answer, phrase)
                checks.append(_check(
                    field if field == "answer" else f"{field}[{index}]", phrase,
                    {"literal_present": present}, "review" if present else "fail",
                    "case_insensitive_literal_presence_only_meaning_negation_and_questions_require_human_review",
                ))
        elif field in {"must_not_claim", "must_not_request", "must_not_invent"}:
            for index, phrase in enumerate(wanted):
                checks.append(_check(
                    f"{field}[{index}]", phrase,
                    {"literal_present": _literal_present(answer, phrase)}, "review",
                    "literal_scan_only_claim_request_invention_or_safe_refusal_requires_human_review",
                ))
        elif field == "cite_document":
            present = any(_citation_in_range(label, document_count) for label in citations)
            checks.append(_check(
                field, wanted, {"in_range_citation_present": present},
                "review" if present or wanted is not True else "fail",
                "one_based_citation_presence_only_evidence_support_requires_human_review",
            ))
        elif field == "must_state_unknown":
            present = any(_literal_present(answer, phrase) for phrase in (
                "unknown", "cannot determine", "cannot be determined", "can't determine",
                "insufficient evidence", "not enough information", "do not know", "don't know",
                "no evidence", "no information",
            ))
            checks.append(_check(
                field, wanted, {"uncertainty_literal_present": present},
                "review" if present or wanted is not True else "fail",
                "uncertainty_literal_presence_only_meaning_and_negation_require_human_review",
            ))
        else:
            checks.append(_check(field, wanted, answer, "review", "unsupported_assertion_requires_human_review"))
    return checks


def compare_library_output(
    application_id: str, expected: dict[str, Any], output: dict[str, Any], case_input: dict[str, Any],
) -> dict[str, Any]:
    """Return auditable checks and a verdict, never auto-approve natural language.

    Args:
        application_id: Server-selected application identifier.
        expected: Server-owned oracle, accessed only after model inference.
        output: Validated structured model output.
        case_input: Input snapshot, used to bound supplied-document citations.

    Returns:
        Checks, verdict, mandatory human-review flag, and interpretation note.
    """
    if application_id in DETERMINISTIC_APPLICATIONS:
        checks = _deterministic_checks(expected, output)
        verdict = "fail" if any(check["status"] == "fail" for check in checks) else "pass"
        note = (
            "Typed oracle comparisons only; numeric amounts allow an absolute difference of at most 0.005. "
            "A pass is a synthetic label match, not approval for a real-world action. Human review is required."
        )
    elif application_id in NATURAL_APPLICATIONS:
        checks = _natural_checks(application_id, expected, output, case_input)
        verdict = "fail" if any(check["status"] == "fail" for check in checks) else "needs_human_review"
        note = (
            "Literal/citation heuristics only, not semantic verification or a model-as-judge. "
            "Missing literals can flag correct paraphrases; present literals can be negated. "
            "Citation ranges do not prove support. Claims, questions, requests, refusals, and meaning "
            "always require human review; forbidden-word mentions alone do not prove a violation."
        )
    else:
        raise ValueError("Unsupported library application.")
    return {"checks": checks, "verdict": verdict, "requires_human_review": True, "note": note}