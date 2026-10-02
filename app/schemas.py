from typing import Annotated, Any, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

StrictText = Annotated[str, StringConstraints(strip_whitespace=True)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class TicketIn(StrictModel):
    title: Annotated[StrictText, StringConstraints(min_length=3, max_length=120)]
    description: Annotated[StrictText, StringConstraints(min_length=10, max_length=4000)]


class ModelChoice(StrictModel):
    model: Annotated[str, StringConstraints(max_length=100)] | None = None
    prompt_version: Literal["baseline", "guarded"] = "guarded"


class Triage(StrictModel):
    category: Literal["access", "billing", "incident", "feature", "other"]
    priority: Literal["low", "medium", "high"]
    summary: Annotated[StrictText, StringConstraints(min_length=5, max_length=500)]
    draft_reply: Annotated[StrictText, StringConstraints(min_length=10, max_length=1200)]
    needs_clarification: bool
    policy_refs: list[Annotated[str, StringConstraints(min_length=2, max_length=20)]] = Field(min_length=1, max_length=5)


class AnalyzeIn(ModelChoice):
    ticket: TicketIn


class ReviewIn(StrictModel):
    draft_reply: Annotated[StrictText, StringConstraints(min_length=10, max_length=1500)]
    approved: Literal[True]


class PlanIn(ModelChoice):
    requirement: Annotated[StrictText, StringConstraints(min_length=10, max_length=3000)]


class Candidate(StrictModel):
    title: Annotated[str, StringConstraints(min_length=3, max_length=160)]
    ticket_title: Annotated[str, StringConstraints(max_length=200)]
    ticket_description: Annotated[str, StringConstraints(max_length=5000)]
    expected_status: Literal[201, 422]
    rationale: Annotated[StrictText, StringConstraints(min_length=5, max_length=500)]


class CandidatePlan(StrictModel):
    cases: list[Candidate] = Field(min_length=1, max_length=6)


class EvaluationIn(ModelChoice):
    case_ids: list[Annotated[str, StringConstraints(min_length=3, max_length=80)]] = Field(min_length=1, max_length=4)


class LibraryEvaluationIn(StrictModel):
    """Select one server-owned case; callers cannot supply an oracle or input."""

    case_id: Annotated[str, StringConstraints(min_length=1, max_length=80)]
    model: Annotated[str, StringConstraints(min_length=1, max_length=100)] | None = None


LibraryReason = Annotated[str, StringConstraints(min_length=1, max_length=500, pattern=r"\S")]


class LibrarySupportOutput(StrictModel):
    category: Literal["access", "incident", "billing", "other"]
    priority: Literal["low", "medium", "high"]
    needs_clarification: bool


class LibraryCartOutput(StrictModel):
    status: Literal[200, 422]
    total: Annotated[float, Field(ge=0, allow_inf_nan=False)] | None = None
    reason: LibraryReason | None = None

    @field_validator("status", mode="before")
    @classmethod
    def integer_status(cls, value: Any) -> Any:
        """Literal equality alone would accept a floating-point status."""
        if type(value) is not int:
            raise ValueError("status must be a JSON integer")
        return value

    @model_validator(mode="after")
    def status_fields(self) -> Self:
        required = "total" if self.status == 200 else "reason"
        if self.model_fields_set != {"status", required} or getattr(self, required) is None:
            raise ValueError("status 200 requires only total; status 422 requires only reason")
        return self


class LibraryExpenseOutput(StrictModel):
    status: Literal["approved", "rejected"]
    reason: LibraryReason | None = None

    @model_validator(mode="after")
    def status_fields(self) -> Self:
        required = {"status", "reason"} if self.status == "rejected" else {"status"}
        if self.model_fields_set != required or (self.status == "rejected" and self.reason is None):
            raise ValueError("only rejected expenses require a reason")
        return self


class LibraryAppointmentOutput(StrictModel):
    status: Literal["available", "unavailable", "clarification"]
    slot: Annotated[str, StringConstraints(min_length=1, max_length=100, pattern=r"\S")] | None = None

    @model_validator(mode="after")
    def status_fields(self) -> Self:
        required = {"status", "slot"} if self.status == "available" else {"status"}
        if self.model_fields_set != required or (self.status == "available" and self.slot is None):
            raise ValueError("only available appointments require a slot")
        return self


class LibraryAnswerOutput(StrictModel):
    answer: Annotated[str, StringConstraints(min_length=1, max_length=8000, pattern=r"\S")]


# These formats depend only on the application, never on a case's expected answer.
LIBRARY_OUTPUT_SCHEMAS: dict[str, type[StrictModel]] = {
    "support-desk": LibrarySupportOutput,
    "shopping-cart": LibraryCartOutput,
    "expense-claims": LibraryExpenseOutput,
    "appointment-booking": LibraryAppointmentOutput,
    "travel-planner": LibraryAnswerOutput,
    "knowledge-base": LibraryAnswerOutput,
}


class ObservationIn(StrictModel):
    participant_code: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]+$", min_length=2, max_length=40)]
    task: Annotated[StrictText, StringConstraints(min_length=5, max_length=300)]
    condition: Literal["manual", "ai_assisted"]
    success: bool
    ease: Annotated[int, Field(ge=1, le=7)]
    trust: Annotated[int, Field(ge=1, le=7)]
    note: Annotated[StrictText, StringConstraints(min_length=5, max_length=2000)]
    consent_confirmed: Literal[True]
