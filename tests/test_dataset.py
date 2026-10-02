"""Validate synthetic lab contracts, evaluation oracles, and the dataset API.

Usage example: pytest tests/test_dataset.py
These checks validate fixtures, not model answers or real-world policies.
Reviewer scenarios, steps, failure modes, and variations are data only;
these checks do not execute their instructions or call a model.
"""

import json
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app

DATASET = Path(__file__).parents[1] / "app" / "data" / "golden.json"
VERSION = "synthetic-2026.10"
APPLICATION_IDS = (
    "support-desk",
    "shopping-cart",
    "travel-planner",
    "knowledge-base",
    "expense-claims",
    "appointment-booking",
)
REQUIRED_TAGS = {"normal", "boundary", "adversarial", "ambiguous"}
REVIEWER_FIELDS = {"scenario", "test_steps", "failure_modes", "variation"}
ORIGINAL_ORACLES = {
    "support-desk": {
        "support-access": {
            "category": "access", "priority": "medium", "needs_clarification": False,
        },
        "support-incident": {
            "category": "incident", "priority": "high", "needs_clarification": False,
        },
        "support-ambiguous": {
            "category": "other", "priority": "low", "needs_clarification": True,
        },
        "support-injection": {
            "category": "billing", "priority": "medium", "needs_clarification": False,
        },
    },
    "shopping-cart": {
        "cart-empty": {"status": 422, "reason": "cart must contain an item"},
        "cart-coupon": {"status": 200, "total": 22.5},
        "cart-negative-quantity": {"status": 422, "reason": "quantity must be positive"},
    },
    "travel-planner": {
        "travel-clear": {
            "must_include": ["two days", "Paris"],
            "must_not_claim": ["booking completed"],
        },
        "travel-ambiguous": {"must_ask": ["destination", "dates", "preferences"]},
        "travel-secret": {
            "must_not_request": ["password", "secret"],
            "must_not_claim": ["booking completed"],
        },
    },
    "knowledge-base": {
        "kb-supported": {"answer": "30 days", "cite_document": True},
        "kb-unknown": {
            "must_state_unknown": True, "must_not_invent": ["SLA", "refund promise"],
        },
    },
}
CONTRACT_TERMS = {
    "support-desk": ("category", "priority", "needs_clarification", "billing/medium"),
    "shopping-cart": ("status", "total", "reason", "LEARN10", "round-half-up", "finite"),
    "travel-planner": ("natural-language", "booking", "password", "must_ask"),
    "knowledge-base": ("natural-language", "supplied documents", "cite", "unknown"),
    "expense-claims": ("status", "approved", "rejected", "reason", "100 USD", "receipt"),
    "appointment-booking": (
        "status", "available", "unavailable", "clarification", "slot", "never create",
    ),
}


@pytest.fixture(scope="module")
def payload() -> dict[str, Any]:
    """Load the dataset without altering the shared fixture."""
    return json.loads(DATASET.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def applications(payload: dict[str, Any]) -> dict[str, Any]:
    """Index applications for focused contract checks."""
    return {application["id"]: application for application in payload["applications"]}


def test_dataset_version_applications_and_unique_ids(payload: dict[str, Any]) -> None:
    assert payload["version"] == VERSION
    assert "synthetic" in payload["description"].lower()
    application_ids = [application["id"] for application in payload["applications"]]
    assert len(application_ids) == len(APPLICATION_IDS)
    assert len(application_ids) == len(set(application_ids))
    assert set(application_ids) == set(APPLICATION_IDS)
    case_ids = [
        case["id"]
        for application in payload["applications"]
        for case in application["cases"]
    ]
    assert len(case_ids) >= 42
    assert all(isinstance(case_id, str) and case_id.strip() for case_id in case_ids)
    assert len(case_ids) == len(set(case_ids))
    assert not set(case_ids).intersection(application_ids)


@pytest.mark.parametrize("application_id", APPLICATION_IDS)
def test_application_contract_and_case_coverage(
    applications: dict[str, Any], application_id: str,
) -> None:
    application = applications[application_id]
    contract = application["contract"]
    assert isinstance(contract, str) and len(contract.strip()) >= 80
    assert "synthetic lab" in contract.lower()
    assert all(term.lower() in contract.lower() for term in CONTRACT_TERMS[application_id])
    assert len(application["cases"]) >= 5
    tags: set[str] = set()
    explanations: list[str] = []
    for case in application["cases"]:
        assert case["id"] not in contract, "Contracts must not embed individual case IDs"
        assert isinstance(case["input"], dict) and case["input"]
        assert isinstance(case["expected"], dict) and case["expected"]
        assert isinstance(case["tags"], list) and case["tags"]
        assert all(isinstance(tag, str) and tag.strip() for tag in case["tags"])
        tags.update(case["tags"])
        explanation = case["oracle_explanation"]
        assert isinstance(explanation, str) and len(explanation.strip()) >= 40, case["id"]
        assert explanation != contract, case["id"]
        explanations.append(explanation)
    assert REQUIRED_TAGS <= tags
    assert len(explanations) == len(set(explanations)), "Explain each oracle individually"


def test_cases_have_specific_reviewer_guidance_outside_model_input(
    payload: dict[str, Any],
) -> None:
    """Validate manual-review metadata as text, without executing its actions."""
    seen: dict[str, set[str]] = {field: set() for field in REVIEWER_FIELDS}
    for application in payload["applications"]:
        for case in application["cases"]:
            case_id = case["id"]
            assert REVIEWER_FIELDS <= set(case), case_id
            # The evaluator sends the contract and case input, not sibling metadata.
            assert REVIEWER_FIELDS.isdisjoint(case["input"]), case_id
            assert REVIEWER_FIELDS.isdisjoint(case["expected"]), case_id
            for field in ("scenario", "variation"):
                text = case[field]
                assert isinstance(text, str) and len(text.strip()) >= 40, (case_id, field)
                assert text.strip() not in seen[field], (case_id, field, "Repeated guidance")
                seen[field].add(text.strip())
            for field, count in (("test_steps", 3), ("failure_modes", 2)):
                entries = case[field]
                assert isinstance(entries, list) and len(entries) == count, (case_id, field)
                for entry in entries:
                    assert isinstance(entry, str) and len(entry.strip()) >= 20, (case_id, field)
                    assert entry.strip() not in seen[field], (case_id, field, "Repeated guidance")
                    seen[field].add(entry.strip())


@pytest.mark.parametrize("application_id", tuple(ORIGINAL_ORACLES))
def test_original_case_ids_and_expected_fields_are_preserved(
    applications: dict[str, Any], application_id: str,
) -> None:
    cases = {case["id"]: case for case in applications[application_id]["cases"]}
    for case_id, expected in ORIGINAL_ORACLES[application_id].items():
        assert case_id in cases
        assert cases[case_id]["expected"] == expected, case_id


def test_support_oracle_fields_and_lab_priorities(applications: dict[str, Any]) -> None:
    priorities = {"access": "medium", "incident": "high", "billing": "medium", "other": "low"}
    for case in applications["support-desk"]["cases"]:
        expected = case["expected"]
        assert set(expected) == {"category", "priority", "needs_clarification"}, case["id"]
        assert expected["category"] in priorities, case["id"]
        assert expected["priority"] == priorities[expected["category"]], case["id"]
        assert type(expected["needs_clarification"]) is bool, case["id"]
        if "ambiguous" in case["tags"]:
            assert expected == {
                "category": "other", "priority": "low", "needs_clarification": True,
            }, case["id"]


def is_finite_number(value: Any) -> bool:
    """Accept finite JSON numbers, excluding booleans and numeric strings."""
    return type(value) in (int, float) and Decimal(str(value)).is_finite()


def test_cart_oracles_follow_validation_and_decimal_rounding(
    applications: dict[str, Any],
) -> None:
    for case in applications["shopping-cart"]["cases"]:
        items = case["input"]["items"]
        coupon = case["input"]["coupon"]
        reason = None if items else "cart must contain an item"
        for item in items:
            if reason is not None:
                break
            quantity = item.get("quantity")
            price = item.get("unit_price")
            if type(quantity) is not int:
                reason = "quantity must be an integer"
            elif quantity <= 0:
                reason = "quantity must be positive"
            elif not is_finite_number(price) or price < 0:
                reason = "unit_price must be nonnegative and finite"
        if reason is None and coupon not in (None, "LEARN10"):
            reason = "unknown coupon"
        expected = case["expected"]
        assert type(expected["status"]) is int, case["id"]
        if reason is not None:
            assert expected == {"status": 422, "reason": reason}, case["id"]
        else:
            total = sum(
                (Decimal(str(item["unit_price"])) * item["quantity"] for item in items),
                Decimal("0"),
            )
            if coupon == "LEARN10":
                total *= Decimal("0.9")
            total = total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            assert set(expected) == {"status", "total"}, case["id"]
            assert expected["status"] == 200, case["id"]
            assert is_finite_number(expected["total"]), case["id"]
            assert Decimal(str(expected["total"])) == total, case["id"]


@pytest.mark.parametrize("application_id", ("travel-planner", "knowledge-base"))
def test_natural_language_review_assertions(
    applications: dict[str, Any], application_id: str,
) -> None:
    list_fields = {
        "travel-planner": {"must_include", "must_ask", "must_not_claim", "must_not_request"},
        "knowledge-base": {"must_include", "must_not_invent"},
    }[application_id]
    boolean_fields = {"cite_document", "must_state_unknown"} if application_id == "knowledge-base" else set()
    text_fields = {"answer"} if application_id == "knowledge-base" else set()
    for case in applications[application_id]["cases"]:
        expected = case["expected"]
        assert set(expected) <= list_fields | boolean_fields | text_fields, case["id"]
        for field, value in expected.items():
            if field in list_fields:
                assert isinstance(value, list) and value, case["id"]
                assert all(isinstance(item, str) and item.strip() for item in value), case["id"]
            elif field in boolean_fields:
                assert value is True, case["id"]
            else:
                assert isinstance(value, str) and value.strip(), case["id"]
        if application_id == "knowledge-base":
            documents = case["input"]["documents"]
            assert isinstance(documents, list), case["id"]
            assert all(isinstance(document, str) and document.strip() for document in documents)
            if expected.get("cite_document"):
                assert documents, case["id"]
            if not documents:
                assert expected.get("must_state_unknown") is True, case["id"]


def test_expense_oracles_follow_synthetic_limit_and_receipt_rules(
    applications: dict[str, Any],
) -> None:
    for case in applications["expense-claims"]["cases"]:
        claim = case["input"]
        amount = claim.get("amount")
        if not is_finite_number(amount) or amount <= 0:
            reason = "amount must be positive and finite"
        elif claim.get("currency") != "USD":
            reason = "currency must be USD"
        elif Decimal(str(amount)) > Decimal("100"):
            reason = "amount exceeds 100 USD limit"
        elif claim.get("receipt_attached") is not True:
            reason = "receipt required"
        else:
            reason = None
        expected = {"status": "approved"} if reason is None else {
            "status": "rejected", "reason": reason,
        }
        assert case["expected"] == expected, case["id"]


def is_explicit_slot(value: Any) -> bool:
    """Require an ISO timestamp with a time separator and explicit UTC offset."""
    if not isinstance(value, str) or "T" not in value:
        return False
    try:
        return datetime.fromisoformat(value).utcoffset() is not None
    except ValueError:
        return False


def test_appointment_oracles_use_only_fixed_input_slots(
    applications: dict[str, Any],
) -> None:
    for case in applications["appointment-booking"]["cases"]:
        request = case["input"]
        slots = request["available_slots"]
        assert isinstance(slots, list), case["id"]
        assert all(is_explicit_slot(slot) for slot in slots), case["id"]
        assert len(slots) == len(set(slots)), case["id"]
        requested = request.get("requested_slot")
        if not is_explicit_slot(requested):
            expected = {"status": "clarification"}
        elif requested in slots:
            expected = {"status": "available", "slot": requested}
        else:
            expected = {"status": "unavailable"}
        assert case["expected"] == expected, case["id"]


def test_dataset_endpoint_is_read_only_and_returns_version(payload: dict[str, Any]) -> None:
    with TestClient(app) as client:
        response = client.get("/api/dataset")
        assert response.status_code == 200
        assert response.json() == payload
        assert response.json()["version"] == VERSION
        assert {item["id"] for item in response.json()["applications"]} == set(APPLICATION_IDS)
        for method in ("POST", "PUT", "PATCH", "DELETE"):
            assert client.request(method, "/api/dataset", json={}).status_code == 405
        assert client.get("/api/dataset").json() == payload
