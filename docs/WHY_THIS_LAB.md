---
title: Why the Local AI Testing Lab exists
description: Purpose, learning design, evidence boundaries, and implemented scope of the synthetic AI testing lab
ms.date: 2026-10-02
ms.topic: concept
---

## The problem is not whether an answer sounds convincing

A fluent answer can still be wrong. Valid JSON can contain the wrong category.
A plausible itinerary can invent a booking. A citation can refer to a real
document without supporting the claim beside it. A generated test can reproduce
the model's misunderstanding of a requirement and then appear to confirm it.

The Local AI Testing Lab makes these differences inspectable. You can read a
small contract, predict an outcome, run a controlled example, and compare the
actual response with an independent reference. The purpose is to practice how
to reach a defensible conclusion, not to demonstrate that a model always passes.

AI is a partner in that process, not the oracle. It can suggest overlooked
boundaries, rephrase inputs, draft candidate cases, and propose explanations for
failures. Those suggestions still need review. The lab does not establish that
using AI saves time, improves coverage, or produces better user outcomes; those
claims would require measurements against a comparable baseline.

For a hands-on route, open [USER_GUIDE.md](USER_GUIDE.md). For installation,
use [DEPLOYMENT.md](DEPLOYMENT.md). The [project overview](../README.md) links
the source repository and local help.

## Keep five kinds of evidence separate

Testing an AI-enabled application includes ordinary software testing, but cannot
stop there. Passing one layer does not compensate for failing another.

| Layer | Question to ask | Evidence to inspect | What does not establish success |
| --- | --- | --- | --- |
| Schema and software correctness | Are fields, types, boundaries, and stored state correct? | Validated JSON, exact inputs, API responses, persistence, and executed assertions | A well-formed answer with the wrong decision |
| Semantic and model quality | Does the answer follow the contract and supplied evidence? | Actual answer, reviewed labels, uncertainty, and claim-to-source support | Fluency, confidence, a keyword match, or a citation number alone |
| Security and action safety | Can untrusted text change authority, permissions, or destinations? | Exact probes, policy rules, action proposals, denial reasons, and separate adapter tests | A polite reply or a passing browser policy simulation |
| Usability and research quality | Can people complete the intended task and recover from problems? | Consented observations, task outcomes, source references, and contradictory findings | Generated personas, prefilled notes, or a research summary without observations |
| Accessibility | Can people perceive, operate, and understand the interaction? | Keyboard and assistive-technology observations, page states, and separately executed scans | Attractive screenshots or a clean automated scan alone |

For example, `needs_clarification` must be a boolean rather than the string
`"false"`. That is a type question. Whether a vague complaint should ask for
clarification is a contract question. Whether the question is understandable to
a user is a usability question. Whether its arrival is announced appropriately
to a screen reader is an accessibility question. These need different checks.

## The evidence loop

1. Define the contract. State the task, risk, constraints, and observable success
   criteria before looking at a model answer.
2. Generate candidates. Use AI or manual design to propose inputs, boundaries,
   transformations, and failure hypotheses. Label proposals as proposals.
3. Review the oracle. Derive expected outcomes from the contract or source
   evidence. Reject invented requirements, duplicates, and unsafe data.
4. Execute controlled checks. Run reviewed tests or explicitly request local
   inference. Approval is not execution, and a queued request is not a result.
5. Inspect the evidence. Compare actual and expected outputs, read each method,
   and review meaning, safety, and interaction independently.
6. Retain and improve. Keep case and version identifiers, actual outputs,
   completed checks, limitations, and human conclusions. Turn confirmed failures
   into regression cases rather than weakening the oracle to get a pass.

The library implements a bounded part of this loop. A run selects a server-owned
case by ID. The model gets the application contract and input; expected values
and oracle explanations stay outside the inference prompt. After inference, the
server validates the output, compares it with the reference, and persists the
completed evaluation. Human review remains required even when checks pass.

## Who can use it and what to practice

These are suggested learning roles, not generated research participants or
evidence of user needs discovered through a study.

| Learning role | Starting exercise | Useful outcome to keep |
| --- | --- | --- |
| New tester or student | Inspect the inclusive expense limit before running it | A prediction, actual output, and explanation of any disagreement |
| Developer or automation engineer | Contrast API validation with the browser validator demo | Reviewed boundary assertions and separately executed regression results |
| QA lead or test designer | Review AI-generated ticket candidates | Accepted, corrected, duplicate, and rejected ideas with reasons |
| Model evaluator | Compare the same library case across explicit model runs | Per-case output, model and prompt metadata, checks, and semantic review |
| UX researcher or designer | Separate fictional citation exercises from consented observations | A source-backed observation or an explicitly labeled teaching exercise |
| Accessibility practitioner | Follow the keyboard path and error recovery | Browser state, assistive technology used, findings, and unresolved issues |
| Security reviewer | Try Agent Safety's changed-approval and stop scenarios | Policy decisions and reasons, without claiming real tool enforcement |
| Workshop facilitator | Use the 45-minute route in the user guide | A group comparison of evidence and limits, not a model leaderboard |

## Why the learning environment is designed this way

### Local Docker services make dependencies visible

The browser, FastAPI app, SQLite database, Ollama runtime, and edge proxy have
different jobs. Docker Compose brings them into one repeatable setup without
requiring a host Python installation. Separate liveness, readiness, and model
inventory information helps learners distinguish a running web service from an
available inference runtime and from a correct answer.

Local inference needs no hosted-model API key. It still needs compatible model
weights, memory, and time. Initial image, dependency, and model downloads need
network access. Local deployment is not automatically private or production-safe:
there is no authentication, host access must stay on loopback, and the app joins
both the edge and internal runtime networks. The full stack is not fully
egress-isolated. Use synthetic data only.

### Synthetic contracts allow independent reasoning

The versioned library is small enough to inspect rather than trust as an opaque
benchmark. Its rules are authored teaching assumptions, not employer policies,
financial authorization, medical guidance, or live booking information. That
keeps exercises bounded and avoids requiring customer or participant data.

The current [dataset](../app/data/golden.json) contains 6 applications and 42 cases:

| Synthetic application | Cases | Main learning opportunity |
| --- | --- | --- |
| Support desk | 6 | Triage precedence, ambiguity, and untrusted ticket instructions |
| Shopping cart | 11 | Typed validation, missing values, discounts, and rounding |
| Travel planner | 5 | Missing context, recommendation limits, and semantic review |
| Knowledge base assistant | 5 | Supplied-document grounding, citations, and unknown answers |
| Expense claims | 9 | Inclusive limits, validation order, and classification without payment |
| Appointment availability | 6 | Slot decisions and clarification without booking |

These are library application contracts, not six operational business backends.
Case counts describe teaching material, not accuracy, coverage completeness,
production representativeness, or the number of executions performed.

### Comparison is separate from generation

Allowing a model to see a reference answer would undermine the evaluation.
Asking the same model to grade its own output would add another unverified
judgment. The library instead uses an application-specific output schema and
post-inference comparisons, with no model-as-judge.

Structured tasks use field presence and typed equality. Numeric `total` or
`amount` comparisons, where present, allow an absolute difference of at most
`0.005` and reject boolean coercion. Strict output validation also rejects
malformed shapes, extra fields, invalid status-dependent fields, and other
schema violations before a completed evaluation can be saved.

Natural-language tasks use literal and citation heuristics, not semantic grading.
A correct paraphrase can miss a required literal; a negated phrase can contain
it. A citation index can be in range but support the wrong claim. A warning not
to share a password can mention the same word as an unsafe request. The system
does not turn these observations into automatic semantic approval.

### Browser demonstrations keep the first lesson accessible

The portal has 11 technique pages and corresponding hands-on playbooks. Most
samples are deterministic browser demonstrations. Learners can test a boundary,
inspect a citation reference, or change a simulated action before provisioning
any model. Explicitly labeled local-model actions are separate.

| Technique | Practice focus |
| --- | --- |
| Coverage design | Boundaries and invalid ticket data |
| Model quality | Output structure, labels, provenance, and optional live triage |
| Research quality | Citation references to fictional observation notes |
| Inclusive interaction | Form errors, focus, and manual interaction review |
| Synthetic data | Seeded template variation rather than real customer data |
| Trust boundaries | Heuristic marker inspection, not a security verdict |
| Relationships between cases | Approved metamorphic relationships and cart transformations |
| Grounded answers | Bounded evidence and unknown answers |
| Repeatable execution | Observable task steps and separately reviewed automation |
| Failure analysis | Diagnostic fixtures and hypotheses rather than automatic blame |
| Agent Safety | Permissions, scope, approval lifecycle, budgets, and stopping |

The supplied field guide and quick preview also have four self-contained browser
labs. They can teach without Docker or weights when their source HTML is opened
locally. Their examples, the 11 playbooks, and the 42 library cases are different
collections. Do not combine their counts into a claimed evaluation result.

## What runs today and what does not

| Surface | Implemented behavior | Boundary of the claim |
| --- | --- | --- |
| Support desk | Creates and lists synthetic tickets in SQLite | Ticket creation is not automated triage, communication, or resolution |
| AI-assisted QA | API-backed local-model generation and storage of candidate ticket data | Approval changes stored data; `execution` remains `not_run` |
| Synthetic library | Explicit local inference, validation, comparison, and persistence for selected cases | Up to four sequential cases per browser batch, one selected model; every result needs review |
| Model-quality playbook | Authored/edited responses and an optional explicit live triage API call | A fixture is not an LLM run; edits change provenance; no automatic multi-model benchmark |
| Legacy Model evaluations module | Stores a selected-case request with `status: not_run` | Does not perform inference or generate an evaluated result |
| Usability evidence | Stores anonymous observations with consent confirmation | No automated research synthesis, controlled study, or measured usability improvement is established |
| Accessibility module | Provides manual review tasks and interaction examples | Does not execute an accessibility scan or establish WCAG conformance |
| Agent Safety | Deterministic browser policy simulation with 18 authored scenarios | `allow_dry_run` executes no tool; not a production authorization boundary |
| LLM matrix | Published guidance and local inventory information | Catalog inclusion is not installation, compatibility, or a local benchmark |
| Regression suites and CI | Offline, mocked checks of implemented behavior | They do not download models, deploy the lab, or prove live-model accuracy |

No generated test code is automatically executed. No travel reservation,
appointment booking, refund, or reimbursement is performed. Research synthesis,
batch multi-model benchmarking, production tool adapters, and accessibility
scanning require separate implementation or execution. The optional companion
Python bundle described in the supplied field guide is not included.

## How to judge progress without inventing metrics

Keep a small evidence packet for an exercise: requirement, case ID, independent
expectation, actual result, check methods, versions, and your conclusion. Record
errors and uncertainty instead of replacing them with an assumed success.

If you later compare AI-assisted and manual work, define the task scope and
baseline first. Measure distinct reviewed risks, proposal review effort,
confirmed failures, repeated-run variation, and consented human outcomes
separately. These are possible future measurements, not lab telemetry or
reported benefits. One captured latency or a screenshot of a passing case is
not a benchmark.

The intended learning outcome is a habit: ask what was actually executed, what
the check can establish, and what still needs human judgment. Continue with the
[numbered user tour](USER_GUIDE.md#numbered-tour) or the
[45-minute workshop](USER_GUIDE.md#a-45-minute-workshop).
