from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

import app.main as main
from app.db import Database
from app.schemas import Candidate, CandidatePlan


def test_local_model_candidate_plan_is_saved_unapproved_and_preserves_inputs(monkeypatch: Any, tmp_path: Path) -> None:
    monkeypatch.setattr(main, "database", Database(str(tmp_path / "lab.sqlite")))

    async def propose(requirement: str, model: str | None) -> tuple[CandidatePlan, str, float]:
        assert "boundary" in requirement
        assert model == "qwen2.5:1.5b"
        return CandidatePlan(cases=[Candidate(
            title="Whitespace-only ticket title",
            ticket_title="   ",
            ticket_description="Synthetic learner cannot sign in to the training portal.",
            expected_status=422,
            rationale="The API trims surrounding whitespace before checking its minimum title length.",
        )]), "qwen2.5:1.5b", 245.8

    monkeypatch.setattr(main.ollama, "propose_test_cases", propose)
    with TestClient(main.app) as client:
        response = client.post("/api/plans", json={"requirement": "Test boundary validation for ticket creation", "model": "qwen2.5:1.5b"})

    assert response.status_code == 201
    plan = response.json()
    assert plan["approved"] is False
    assert plan["execution"] == "not_run"
    assert plan["cases"][0]["ticket_title"] == "   "
    assert plan["cases"][0]["expected_status"] == 422
    assert plan["model"] == "qwen2.5:1.5b"
    assert plan["latency_ms"] == 245.8


def test_candidate_schema_rejects_model_output_with_extra_fields() -> None:
    try:
        CandidatePlan.model_validate({"cases": [{
            "title": "Valid candidate title",
            "ticket_title": "Synthetic title",
            "ticket_description": "Synthetic ticket body for validation.",
            "expected_status": 201,
            "rationale": "The required fields look plausible for a successful case.",
            "shell_command": "not allowed",
        }]})
    except ValueError:
        return
    raise AssertionError("Candidate schema accepted an unexpected executable field.")
