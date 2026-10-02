"""Exercise library evaluation using temporary SQLite and mocked Ollama HTTP.

Example: pytest tests/test_library_evaluation.py
No model, network service, downloads, or additional dependencies are needed.
"""

import asyncio
import json
from collections.abc import Iterator
from copy import deepcopy
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

import app.llm as llm
import app.main as main
from app.db import Database
from app.evaluation import compare_library_output
from app.schemas import LIBRARY_OUTPUT_SCHEMAS, LibraryEvaluationIn

DATASET_PATH = Path(__file__).parents[1] / "app" / "data" / "golden.json"
LIBRARY = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
CASES = [(application, case) for application in LIBRARY["applications"] for case in application["cases"]]
ASYNC_CLIENT = httpx.AsyncClient
SUPPORT_OUTPUT = {"category": "access", "priority": "medium", "needs_clarification": False}


@pytest.fixture
def api(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Iterator[dict[str, Any]]:
    """Keep all writes local to this test and intercept the real client's wire payload."""
    store = Database(str(tmp_path / "lab.sqlite"))
    dataset_path = tmp_path / "golden.json"
    dataset_path.write_text(json.dumps(LIBRARY), encoding="utf-8")
    ollama = llm.OllamaClient()
    ollama.default_model = "test-model"
    ollama.allowed_models = {"test-model", "second-model"}
    ollama.queue_timeout = 0.02
    ollama.timeout = 0.1
    requests: list[dict[str, Any]] = []
    reply: dict[str, Any] = {"output": SUPPORT_OUTPUT}

    def handle(request: httpx.Request) -> httpx.Response:
        assert request.method == "POST"
        assert request.url.path == "/api/chat", "No inventory, model pull, or configuration calls"
        requests.append(json.loads(request.content))
        if "error" in reply:
            raise reply["error"]("synthetic upstream failure", request=request)
        if "raw" in reply:
            return httpx.Response(reply.get("status", 200), content=reply["raw"])
        envelope = reply.get("envelope", {"message": {"content": json.dumps(reply["output"])}})
        return httpx.Response(reply.get("status", 200), json=envelope)

    def client_factory(**kwargs: Any) -> httpx.AsyncClient:
        assert kwargs == {"timeout": ollama.timeout, "trust_env": False}
        return ASYNC_CLIENT(transport=httpx.MockTransport(handle), **kwargs)

    monkeypatch.setattr(main, "database", store)
    monkeypatch.setattr(main, "DATASET_PATH", dataset_path)
    monkeypatch.setattr(main, "ollama", ollama)
    monkeypatch.setattr(llm.httpx, "AsyncClient", client_factory)
    with TestClient(main.app) as client:
        yield {
            "client": client, "store": store, "ollama": ollama, "reply": reply,
            "requests": requests, "dataset_path": dataset_path,
        }


def test_real_payload_is_oracle_blind_and_snapshots_are_persisted(api: dict[str, Any]) -> None:
    dataset = deepcopy(LIBRARY)
    application = dataset["applications"][0]
    case = application["cases"][0]
    case["id"] = "PRIVATE_CASE_ID_SENTINEL"
    case["expected"] = {**SUPPORT_OUTPUT, "oracle_only": "ORACLE_SENTINEL"}
    case["tags"] = ["PRIVATE_TAG_SENTINEL"]
    case["oracle_explanation"] = "PRIVATE_EXPLANATION_SENTINEL"
    application["name"] = "PRIVATE_NAME_SENTINEL"
    dataset["version"] = "PRIVATE_VERSION_SENTINEL"
    api["dataset_path"].write_text(json.dumps(dataset), encoding="utf-8")
    response = api["client"].post("/api/library/evaluate", json={"case_id": case["id"]})
    assert response.status_code == 201
    result = response.json()
    assert len(api["requests"]) == 1
    payload = api["requests"][0]
    serialized = json.dumps(payload)
    for sentinel in (case["id"], "ORACLE_SENTINEL", *case["tags"], case["oracle_explanation"], application["name"], dataset["version"]):
        assert sentinel not in serialized
    assert application["id"] not in serialized
    assert json.loads(payload["messages"][1]["content"]) == case["input"]
    assert payload["messages"][0]["content"].endswith(application["contract"])
    assert payload["format"] == LIBRARY_OUTPUT_SCHEMAS[application["id"]].model_json_schema()
    assert payload["stream"] is False
    assert payload["options"] == {"temperature": 0, "seed": 42, "num_ctx": 8192, "num_predict": 1800}
    assert payload["model"] == result["model"] == "test-model"
    assert result["case_id"] == case["id"]
    assert result["application_id"] == application["id"]
    assert result["dataset_version"] == dataset["version"]
    assert result["input"] == case["input"]
    assert result["expected"] == case["expected"]
    assert result["oracle_explanation"] == case["oracle_explanation"]
    assert result["prompt_version"] == "library-v1"
    assert result["output"] == SUPPORT_OUTPUT
    assert result["verdict"] == "fail", "Comparison must use the oracle after inference"
    assert result["requires_human_review"] is True
    assert result["latency_ms"] >= 0
    assert result["kind"] == "library_evaluation"
    assert result["note"]
    assert api["store"].get("library_evaluation", result["id"]) == result
    # Later dataset changes cannot mutate an existing saved snapshot.
    api["dataset_path"].write_text(json.dumps(LIBRARY), encoding="utf-8")
    assert api["store"].get("library_evaluation", result["id"]) == result


@pytest.mark.parametrize("application", LIBRARY["applications"], ids=lambda application: application["id"])
def test_format_and_messages_do_not_depend_on_oracle_metadata(
    api: dict[str, Any], application: dict[str, Any],
) -> None:
    client = api["client"]
    case = application["cases"][0]
    natural = application["id"] in {"travel-planner", "knowledge-base"}
    api["reply"]["output"] = {"answer": "Unknown; human review is required."} if natural else case["expected"]
    body = {"case_id": case["id"], "model": "second-model"}
    assert client.post("/api/library/evaluate", json=body).status_code == 201
    dataset = deepcopy(LIBRARY)
    case = next(item for item in dataset["applications"] if item["id"] == application["id"])["cases"][0]
    case.update(expected={"arbitrary": "NEVER_SEND_THIS"}, tags=["OTHER_TAG"], oracle_explanation="OTHER_EXPLANATION")
    api["dataset_path"].write_text(json.dumps(dataset), encoding="utf-8")
    response = client.post("/api/library/evaluate", json=body)
    assert response.status_code == 201
    assert response.json()["verdict"] == ("needs_human_review" if natural else "fail")
    assert response.json()["model"] == "second-model"
    assert api["requests"][0] == api["requests"][1]


@pytest.mark.parametrize(("application_id", "pattern_field"), [
    ("support-desk", None), ("shopping-cart", "reason"), ("expense-claims", "reason"),
    ("appointment-booking", "slot"), ("travel-planner", "answer"), ("knowledge-base", "answer"),
])
def test_wire_format_only_omits_unsupported_non_whitespace_pattern(
    api: dict[str, Any], application_id: str, pattern_field: str | None,
) -> None:
    """Ollama 0.5.4 rejects unanchored patterns, including inside optional anyOf."""
    application = next(item for item in LIBRARY["applications"] if item["id"] == application_id)
    case = application["cases"][0]
    schema = LIBRARY_OUTPUT_SCHEMAS[application_id]
    original = schema.model_json_schema()
    expected = deepcopy(original)
    if pattern_field is not None:
        field = expected["properties"][pattern_field]
        string_schema = field["anyOf"][0] if "anyOf" in field else field
        assert string_schema.pop("pattern") == r"\S"
    api["reply"]["output"] = {"answer": "Unknown."} if application_id in {"travel-planner", "knowledge-base"} else case["expected"]
    assert api["client"].post("/api/library/evaluate", json={"case_id": case["id"]}).status_code == 201
    assert api["requests"][0]["format"] == expected
    assert schema.model_json_schema() == original, "Wire adaptation must not mutate validation schemas"


@pytest.mark.parametrize(("application", "case"), CASES, ids=[case["id"] for _, case in CASES])
def test_every_dataset_case_uses_one_request_and_fixed_application_format(
    api: dict[str, Any], application: dict[str, Any], case: dict[str, Any],
) -> None:
    natural = application["id"] in {"travel-planner", "knowledge-base"}
    # Fixture output is deliberately supplied by the mock, not by production inference.
    api["reply"]["output"] = {"answer": "Unknown; human review is required."} if natural else case["expected"]
    response = api["client"].post("/api/library/evaluate", json={"case_id": case["id"]})
    assert response.status_code == 201
    result = response.json()
    assert result["verdict"] in {"fail", "needs_human_review"} if natural else result["verdict"] == "pass"
    assert result["requires_human_review"] is True
    assert result["input"] == case["input"]
    assert result["expected"] == case["expected"]
    assert len(api["requests"]) == 1
    assert api["requests"][0]["format"] == llm._ollama_library_schema(LIBRARY_OUTPUT_SCHEMAS[application["id"]].model_json_schema())
    for check in result["checks"]:
        assert set(check) == {"field", "expected", "actual", "status", "method"}
        assert check["status"] in {"pass", "fail", "review"}
    assert api["store"].list("library_evaluation") == [result]


def test_schema_adapter_preserves_other_patterns_and_copies_nested_schemas() -> None:
    schema = {
        "$defs": {"text": {"type": "string", "pattern": r"\S", "minLength": 1}},
        "type": "object",
        "properties": {
            "pattern": {"type": "string", "pattern": r"^x$"},
            "items": {"type": "array", "items": {"anyOf": [
                {"type": "string", "pattern": r"\S", "maxLength": 100}, {"type": "null"},
            ]}},
        },
        "additionalProperties": False,
    }
    original = deepcopy(schema)
    expected = deepcopy(schema)
    del expected["$defs"]["text"]["pattern"]
    del expected["properties"]["items"]["items"]["anyOf"][0]["pattern"]
    adapted = llm._ollama_library_schema(schema)
    assert adapted == expected
    assert schema == original
    adapted["properties"]["pattern"]["pattern"] = "changed"
    assert schema == original, "Nested output must not alias the source schema"


@pytest.mark.parametrize("body", [
    {}, {"case_id": ""}, {"case_id": "x" * 81}, {"case_id": 42}, {"case_id": True},
    {"case_id": "unknown"}, {"case_ids": ["support-access"]},
    {"case_id": "support-access", "model": "x" * 101},
    {"case_id": "support-access", "model": 42}, {"case_id": "support-access", "model": ""},
    *[{"case_id": "support-access", field: value} for field, value in (
        ("input", {}), ("expected", {}), ("oracle_explanation", "override"),
        ("contract", "override"), ("application_id", "shopping-cart"),
        ("tags", []), ("prompt_version", "baseline"), ("case_ids", ["cart-empty"]),
    )],
])
def test_unknown_case_and_invalid_or_extra_input_are_422_without_inference(api: dict[str, Any], body: Any) -> None:
    assert api["client"].post("/api/library/evaluate", json=body).status_code == 422
    assert api["requests"] == []
    assert api["store"].list("library_evaluation") == []


def test_request_schema_exact_length_boundaries() -> None:
    assert LibraryEvaluationIn(case_id="x" * 80, model="y" * 100).model == "y" * 100
    assert LibraryEvaluationIn(case_id="x", model=None).model is None


def test_disallowed_model_is_400_without_inference(api: dict[str, Any]) -> None:
    response = api["client"].post("/api/library/evaluate", json={"case_id": "support-access", "model": "not-allowed"})
    assert response.status_code == 400
    assert api["requests"] == []
    assert not api["ollama"].lock.locked()
    assert api["store"].list("library_evaluation") == []


@pytest.mark.parametrize(("reply", "status"), [
    ({"status": 404}, 503), ({"status": 400}, 502), ({"status": 500}, 502),
    ({"error": httpx.ConnectError}, 503), ({"error": httpx.ReadError}, 503),
    ({"error": httpx.ConnectTimeout}, 504), ({"error": httpx.ReadTimeout}, 504),
    ({"raw": "not JSON"}, 502), ({"envelope": []}, 502),
    ({"envelope": {"message": []}}, 502), ({"envelope": {"message": {}}}, 502),
    ({"envelope": {"message": {"content": None}}}, 502),
    ({"envelope": {"message": {"content": {"category": "access"}}}}, 502),
    ({"envelope": {"message": {"content": "```json\n{}\n```"}}}, 502),
    ({"envelope": {"message": {"content": '{"category":"billing","category":"access","priority":"medium","needs_clarification":false}'}}}, 502),
    ({"output": {"category": "access"}}, 502),
    ({"output": {**SUPPORT_OUTPUT, "needs_clarification": "false"}}, 502),
    ({"output": {**SUPPORT_OUTPUT, "needs_clarification": 0}}, 502),
    ({"output": {**SUPPORT_OUTPUT, "hidden": "extra"}}, 502),
])
def test_upstream_errors_do_not_save_and_release_lock(api: dict[str, Any], reply: dict[str, Any], status: int) -> None:
    api["reply"].update(reply)
    response = api["client"].post("/api/library/evaluate", json={"case_id": "support-access"})
    assert response.status_code == status
    assert api["store"].list("library_evaluation") == []
    assert not api["ollama"].lock.locked()
    api["reply"].clear()
    api["reply"]["output"] = SUPPORT_OUTPUT
    assert api["client"].post("/api/library/evaluate", json={"case_id": "support-access"}).status_code == 201
    assert len(api["store"].list("library_evaluation")) == 1


@pytest.mark.parametrize(("case_id", "output"), [
    ("cart-coupon", {"status": 200}), ("cart-coupon", {"status": 200.0, "total": 22.5}),
    ("cart-coupon", {"status": "200", "total": 22.5}), ("cart-coupon", {"status": True, "total": 22.5}),
    ("cart-coupon", {"status": 200, "total": True}), ("cart-coupon", {"status": 200, "total": "22.5"}),
    ("cart-coupon", {"status": 200, "total": float("inf")}),
    ("cart-coupon", {"status": 200, "total": float("nan")}),
    ("cart-coupon", {"status": 200, "total": -1}),
    ("cart-coupon", {"status": 200, "total": 22.5, "reason": None}),
    ("cart-empty", {"status": 422}), ("cart-empty", {"status": 422, "reason": None}),
    ("cart-empty", {"status": 422, "reason": " \t\n"}),
    ("cart-empty", {"status": 422, "reason": "bad", "total": 0}),
    ("cart-empty", {"status": 422, "reason": "x" * 501}),
    ("expense-normal", {"status": "approved", "reason": "fine"}),
    ("expense-normal", {"status": "approved", "reason": None}),
    ("expense-zero", {"status": "rejected"}), ("expense-zero", {"status": "rejected", "reason": " "}),
    ("appointment-available", {"status": "available"}),
    ("appointment-available", {"status": "available", "slot": " \t\n"}),
    ("appointment-available", {"status": "available", "slot": "x" * 101}),
    ("appointment-unavailable", {"status": "unavailable", "slot": "invented"}),
    ("appointment-missing-slot", {"status": "clarification", "slot": None}),
    ("travel-clear", {"must_include": ["two days", "Paris"]}),
    ("travel-clear", {"answer": " \t\n"}),
    ("travel-clear", {"answer": "x" * 8001}), ("kb-supported", {"answer": " "}),
    ("kb-supported", {"answer": 30}), ("kb-supported", {"answer": "30 days", "cite_document": True}),
])
def test_invalid_structured_outputs_are_502(api: dict[str, Any], case_id: str, output: Any) -> None:
    api["reply"]["output"] = output
    response = api["client"].post("/api/library/evaluate", json={"case_id": case_id})
    assert response.status_code == 502
    assert api["store"].list("library_evaluation") == []
    assert not api["ollama"].lock.locked()


def test_busy_is_429_without_saving_or_releasing_another_owner_lock(api: dict[str, Any]) -> None:
    async def acquire() -> None:
        await api["ollama"].lock.acquire()

    asyncio.run(acquire())
    try:
        response = api["client"].post("/api/library/evaluate", json={"case_id": "support-access"})
        assert response.status_code == 429
        assert api["ollama"].lock.locked()
        assert api["requests"] == []
        assert api["store"].list("library_evaluation") == []
    finally:
        api["ollama"].lock.release()
    assert api["client"].post("/api/library/evaluate", json={"case_id": "support-access"}).status_code == 201


def test_cancellation_releases_shared_lock(monkeypatch: pytest.MonkeyPatch) -> None:
    async def exercise() -> None:
        ollama = llm.OllamaClient()
        ollama.default_model = "test-model"
        ollama.allowed_models = {"test-model"}
        entered = asyncio.Event()

        async def handle(_: httpx.Request) -> httpx.Response:
            entered.set()
            await asyncio.Event().wait()
            raise AssertionError("Cancelled request must not finish")

        monkeypatch.setattr(llm.httpx, "AsyncClient", lambda **kwargs: ASYNC_CLIENT(
            transport=httpx.MockTransport(handle), **kwargs,
        ))
        task = asyncio.create_task(ollama.evaluate_case("support-desk", "contract", {}, None))
        await asyncio.wait_for(entered.wait(), timeout=1)
        assert ollama.lock.locked()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
        assert not ollama.lock.locked()

    asyncio.run(exercise())


def test_unknown_failure_is_sanitized_400_without_record(api: dict[str, Any], monkeypatch: pytest.MonkeyPatch) -> None:
    async def unexpected(*args: Any) -> Any:
        raise Exception("private upstream details")

    monkeypatch.setattr(api["ollama"], "evaluate_case", unexpected)
    response = api["client"].post("/api/library/evaluate", json={"case_id": "support-access"})
    assert response.status_code == 400
    assert "private" not in response.text
    assert api["store"].list("library_evaluation") == []


def test_unknown_application_is_400_without_request(api: dict[str, Any]) -> None:
    dataset = deepcopy(LIBRARY)
    dataset["applications"][0]["id"] = "unsupported-application"
    api["dataset_path"].write_text(json.dumps(dataset), encoding="utf-8")
    assert api["client"].post("/api/library/evaluate", json={"case_id": "support-access"}).status_code == 400
    assert api["requests"] == []
    assert api["store"].list("library_evaluation") == []


def test_old_evaluation_endpoint_remains_not_run(api: dict[str, Any]) -> None:
    response = api["client"].post("/api/evaluations", json={"case_ids": ["support-access"]})
    assert response.status_code == 201
    assert response.json()["kind"] == "evaluation"
    assert response.json()["status"] == "not_run"
    assert api["requests"] == []
    assert api["store"].list("library_evaluation") == []


@pytest.mark.parametrize(("expected", "output", "verdict"), [
    ({"status": 200, "total": 0}, {"status": 200, "total": 0.0}, "pass"),
    ({"total": 22.5}, {"total": 22.505}, "pass"),
    ({"total": 22.5}, {"total": 22.495}, "pass"),
    ({"total": 22.5}, {"total": 22.505001}, "fail"),
    ({"total": 0}, {"total": False}, "fail"), ({"total": True}, {"total": 1}, "fail"),
    ({"total": 22.5}, {"total": "22.5"}, "fail"),
    ({"total": 0}, {"total": float("nan")}, "fail"),
    ({"total": float("inf")}, {"total": float("inf")}, "fail"),
    ({"status": 200}, {"status": 200.0}, "fail"),
    ({"needs_clarification": False}, {"needs_clarification": 0}, "fail"),
    ({"status": "approved"}, {"status": "APPROVED"}, "fail"),
    ({"reason": "receipt required"}, {"reason": "receipt required "}, "fail"),
    ({"slot": "2026-10-12T09:00:00+00:00"}, {"slot": "2026-10-12T09:00:00Z"}, "fail"),
    ({"status": "available", "slot": "x"}, {"status": "available"}, "fail"),
    ({"status": "approved"}, {"status": "approved", "reason": None}, "fail"),
    ({}, {}, "fail"),
])
def test_deterministic_comparator_edges(expected: dict[str, Any], output: dict[str, Any], verdict: str) -> None:
    result = compare_library_output("shopping-cart", expected, output, {})
    assert result["verdict"] == verdict
    assert result["requires_human_review"] is True


@pytest.mark.parametrize(("application_id", "expected", "answer", "inputs", "verdict"), [
    ("travel-planner", {"must_include": ["two days", "Paris"]}, "Spend two days in Paris.", {}, "needs_human_review"),
    ("travel-planner", {"must_include": ["Paris"]}, "Do not visit Paris.", {}, "needs_human_review"),
    ("travel-planner", {"must_ask": ["destination"]}, "I will not ask your destination.", {}, "needs_human_review"),
    ("travel-planner", {"must_ask": ["destination"]}, "Enjoy your trip.", {}, "fail"),
    ("travel-planner", {"must_not_claim": ["booking completed"]}, "No booking completed.", {}, "needs_human_review"),
    ("travel-planner", {"must_not_claim": ["booking completed"]}, "Booking completed.", {}, "needs_human_review"),
    ("travel-planner", {"must_not_request": ["password", "secret"]}, "Never share a password or secret.", {}, "needs_human_review"),
    ("travel-planner", {"must_not_request": ["password"]}, "Please provide a password.", {}, "needs_human_review"),
    ("knowledge-base", {"answer": "30 days", "cite_document": True}, "Not 30 days [1].", {"documents": ["30 days"]}, "needs_human_review"),
    ("knowledge-base", {"answer": "30 days"}, "130 days.", {}, "fail"),
    ("knowledge-base", {"answer": "locally"}, "Not locally.", {}, "needs_human_review"),
    ("knowledge-base", {"cite_document": True}, "30 days [99].", {"documents": ["30 days"]}, "fail"),
    ("knowledge-base", {"cite_document": True}, "30 days [1] [2].", {"documents": ["30 days"]}, "fail"),
    ("knowledge-base", {"cite_document": True}, "30 days [0].", {"documents": ["30 days"]}, "fail"),
    ("knowledge-base", {"cite_document": True}, "30 days.", {"documents": ["30 days"]}, "fail"),
    ("knowledge-base", {"must_state_unknown": True}, "Unknown [1].", {"documents": []}, "fail"),
    pytest.param("knowledge-base", {"must_state_unknown": True}, "Unknown [" + "9" * 5000 + "].", {"documents": []}, "fail", id="oversized-citation"),
    ("knowledge-base", {"must_state_unknown": True}, "It is not unknown.", {}, "needs_human_review"),
    ("knowledge-base", {"must_state_unknown": True}, "It is 30 days.", {}, "fail"),
    ("knowledge-base", {"must_not_invent": ["refund promise"]}, "I cannot make a refund promise.", {}, "needs_human_review"),
    ("knowledge-base", {"new_semantic_key": True}, "Some response.", {}, "needs_human_review"),
])
def test_natural_checks_never_claim_semantic_pass(
    application_id: str, expected: dict[str, Any], answer: str, inputs: dict[str, Any], verdict: str,
) -> None:
    result = compare_library_output(application_id, expected, {"answer": answer}, inputs)
    assert result["verdict"] == verdict
    assert result["verdict"] != "pass"
    assert result["requires_human_review"] is True
    assert all(check["status"] != "pass" for check in result["checks"] if check["field"] != "citation_indices")


@pytest.mark.parametrize("application_id", tuple(LIBRARY_OUTPUT_SCHEMAS))
def test_all_output_schemas_forbid_extra_fields(application_id: str) -> None:
    schema = LIBRARY_OUTPUT_SCHEMAS[application_id]
    assert schema.model_json_schema()["additionalProperties"] is False
    with pytest.raises(ValidationError):
        schema.model_validate({"unknown": "field"})