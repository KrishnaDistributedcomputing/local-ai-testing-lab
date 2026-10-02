---
title: Use the Local AI Testing Lab
description: A hands-on tour with screenshot help, first evaluations, evidence interpretation, and a 45-minute workshop
ms.date: 2026-10-02
ms.topic: tutorial
---

## Choose your starting path

You do not need AI experience to begin. Start with one rule and one case. Predict
what should happen before reading a generated answer, then keep what actually
happened, including failures.

| Your starting point | Next action |
| --- | --- |
| No tools installed | Follow [DEPLOYMENT.md](DEPLOYMENT.md) for official installers, checkpoints, and the ten-step setup |
| Want to explore without a model | Follow [the no-model path](#explore-without-a-model) |
| Local stack and weights are ready | Follow [the numbered tour](#numbered-tour), starting with one library case |
| Facilitating a group | Use [the 45-minute workshop](#a-45-minute-workshop) after setup |
| Unsure what the lab implements | Read [WHY_THIS_LAB.md](WHY_THIS_LAB.md) and [the module boundaries](#other-modules-and-their-boundaries) |
| Something failed | Use [the FAQ](#frequently-asked-questions) and [deployment troubleshooting](DEPLOYMENT.md#10-troubleshoot-without-weakening-isolation) |

> [!WARNING]
> This is an unauthenticated, local teaching lab. Use synthetic data only, never
> credentials, customer information, or real financial details. Keep access on
> `127.0.0.1`; do not publish the lab or Ollama on the internet. Nothing here
> transfers money, books travel, or sends a customer reply.

Links to `localhost:8091` open your own running lab, not a hosted demonstration.
If you changed `HOST_PORT`, substitute that port. GitHub hosts source and
documentation, not the FastAPI, SQLite, and Ollama runtime.

## How to read the screenshots

The seven screenshot positions below illustrate the capture set dated
2026-10-02. They are not live or current telemetry, a model benchmark, proof of a
UX study, or a promise of the same result. Any displayed tickets, cases,
observations, and evaluation records are synthetic teaching records. IDs,
latency, model availability, navigation, and outputs can differ in your session.
Use the written steps and your current evidence rather than copying a screenshot's
status. Select an image to inspect it at full size in your Markdown viewer.

## Explore without a model

### Read and experiment without Docker

Open [AI_Testing_Preview.html](../AI_Testing_Preview.html) or
[AI_Testing_Field_Guide.html](../AI_Testing_Field_Guide.html) from your checkout
in a browser. Each supplied guide has four self-contained browser labs. Their
interactive portions need JavaScript, not model weights or an API key. Guide
text remains readable without JavaScript. Portal links require a running stack;
following an external reference opens an external site.

The field guide's optional companion Python bundle is not included in this
repository. Do not confuse a described exercise with an executed local result.

### Use the portal before downloading weights

Follow deployment steps 1 through 4, skip step 5's model provisioning, then start
the whole stack in step 6. Images and dependencies still need downloading during
initial setup; only model weights are optional. Model readiness will remain
incomplete, but the app can serve the library and non-model exercises.

1. Open [Home](http://localhost:8091) and choose **Quick preview** or **Field guide**.
2. Choose **Techniques**, then a focused page such as **Coverage design** or
   **Agent Safety**. Run a deterministic sample and inspect its source label.
3. Browse the [synthetic library](http://localhost:8091/#dataset). Expand a case
   and inspect the input and expected reference without selecting Run.
4. Browse the [LLM matrix](http://localhost:8091/models) as guidance. An entry in
   the matrix is not a downloaded model.

Do not use missing-model errors as evidence about answer quality. To add weights
later, return to deployment step 5 and stop the runtime writers before provisioning.
The [local Help & setup page](http://localhost:8091/help) has copyable commands
and symptom-based help; its copy buttons do not execute commands or install tools.

## Numbered tour

### 1. Find your way around Home

Open [Home](http://localhost:8091). The top navigation leads to techniques, the
LLM matrix, the two supplied guides, and Help & setup. The home page also has
Deployment status, five module buttons, the synthetic library, and the technique
directory. The library is below the modules; you do not need to create a ticket
before running a library case.

Use **Skip to main content** when navigating by keyboard. Module buttons reveal
their corresponding forms; changing a module is not a model run. Start with the
library rather than the request-only **Model evaluations** module.

![Home navigation and Local AI Testing Lab heading](../app/static/screenshots/01-home.png)

Illustrative screenshot, captured 2026-10-02: Home is the entry point. This is
not live or current telemetry; any displayed records are synthetic. Navigation
may differ from the captured revision.

### 2. Check liveness, readiness, and inventory separately

1. Open [liveness](http://localhost:8091/health). A `status` of `live` means the
   web service responded, not that a model can answer.
2. Open [readiness](http://localhost:8091/ready). Inspect its reported components,
   including database, static assets, Ollama access, and default-model inventory.
   A 503 response means readiness needs attention. This is not a comprehensive
   database audit or an inference test.
3. Return to [Deployment status](http://localhost:8091/#runtime) and select
   **Refresh**. Read individual tiles, not only the summary.
4. For the real-model path, confirm the default weights were provisioned and
   continue to one explicit library run. Inventory presence does not prove
   runtime compatibility or correctness.

![Deployment status area for inspecting individual local service components](../app/static/screenshots/02-readiness.png)

Illustrative screenshot, captured 2026-10-02: Readiness is separate from a model
evaluation. This is not live or current telemetry; any displayed records are
synthetic. Refresh your own deployment rather than assuming these states apply.

### 3. Filter the library and manage the selection

Open the [synthetic library](http://localhost:8091/#dataset). It contains
6 applications and 42 synthetic cases. Application buttons, the **Case tag**
selector, and **Search cases** combine to narrow the visible list. The count
shows visible cases, not executed tests or passing cases.

1. Select **Reset filters** if you already have filters applied.
2. Search for `expense-at-limit` and expand its case details.
3. Check **Select expense-at-limit**. The runner shows the selection count.
4. Try changing the application filter. The selected case remains in the
   selection list, marked as hidden by current filters when appropriate.
5. Use a case's **Remove** button or **Clear selection** to deselect it.

Select at most four distinct cases. Resetting filters does not clear selection;
clearing selection does not reset filters. Selection is kept within this page
session until removed or the page reloads. Always inspect the runner's selected
list before Run so a hidden selection does not surprise you.

![Synthetic library controls for filtering, selecting cases, and choosing a local model](../app/static/screenshots/03-library.png)

Illustrative screenshot, captured 2026-10-02: Filters change what is visible, not
the retained selection. This is not live or current telemetry; displayed case
and selection records are synthetic.

### 4. Inspect the contract, input, and oracle before running

Expand **Application contract (synthetic assumptions)**. Then read **Input sent
to model**, **Expected reference (not sent)**, **Why this outcome?**, the exercise
steps, failure modes, and variation. An oracle is the independent rule-based
reference for judging an output, not another model's opinion.

For `expense-at-limit`, inspect these facts:

* `amount` is the JSON number `100`.
* `currency` is the string `"USD"`.
* `receipt_attached` is the boolean `true`, not the string `"true"`.
* The cap is inclusive: an otherwise valid claim at 100 USD is approved.
* The expected output contains only `status: "approved"`, with no `reason` field.

Predict that classification yourself. A manager-approval requirement would be
invented; a rejected result solely because the amount equals the cap would
violate the contract. The suggested variation at `100.01` crosses the boundary,
but reading a variation does not execute it or edit the server-owned case.

The library sends the contract and input to the model, not the expected reference
or oracle explanation. Do not paste the expected answer into a prompt and then
describe its repetition as independent evaluation. Approval is only a synthetic
classification here, not permission to reimburse anyone.

![Expanded case details with model input, independent expected reference, and oracle explanation](../app/static/screenshots/04-oracle.png)

Illustrative screenshot, captured 2026-10-02: Read the independent oracle before
the model output. This is not live or current telemetry; the case and any
displayed records are synthetic, not a real organization's policy.

### 5. Choose an available model without mistaking guidance for readiness

In **Run and review selected cases**, select **Refresh models**. The library
runner requires a model to be both installed and allowlisted. Missing models
are disabled. If inventory cannot be read, evaluation is disabled rather than
guessing that a model is available. Choose installed `qwen2.5:1.5b` for the default
setup, or another explicitly provisioned and compatible allowlisted model.

Open the [LLM matrix](http://localhost:8091/models) to compare published strengths,
constraints, model cards, suggested exercises, and inventory status. Its technique
filter and search narrow guidance; **Local benchmark: not run** is not a score.
The matrix refresh does not install weights or run a benchmark.

Only the setup profile downloads weights; ordinary app startup and model
selection do not. An allowlist name is permission to request a model, not proof
that its weights exist. Some catalog models need a newer runtime than pinned
Ollama 0.5.4 and more resources. Follow
[model configuration guidance](DEPLOYMENT.md#3-review-optional-configuration)
before adding them.

![LLM matrix with model guidance, constraints, technique links, and local availability](../app/static/screenshots/06-models.png)

Illustrative screenshot, captured 2026-10-02: Published guidance and inventory
are distinct. This is not live or current telemetry or a local benchmark; any
displayed exercise records are synthetic.

### 6. Run explicitly and distinguish completion from a request error

1. Confirm the selected-case list and model. Start with one case.
2. Select **Run selected cases with local model** once.
3. Wait for local inference. The progress message identifies the current case.
4. Use **Jump to evaluation evidence** to inspect the completed record.

Requests run sequentially and stop at the first request error. Completed results
already received remain visible; later cases are not attempted. A completed case
whose checks fail does not stop the batch. The UI does not automatically retry.
Controls are disabled during the batch to prevent selection changes.

An HTTP 201 response is the API's completed-evaluation response, not a quality
verdict. For example, a cart output may contain `status: 422` to represent the
correct synthetic rejection while the evaluation request itself completed with
HTTP 201. Keep transport status, application output, and evaluation verdict
separate.

A timeout, rejected output, unreadable response, or dropped connection is not a
passing result. If the connection is lost, persistence may be unknown: do not
assume nothing was saved or that clicking Run again is harmless. Keep the error
message and investigate before submitting another request.

### 7. Read every field and interpret the checks

The **Evaluation evidence** region shows expected and actual outputs, input,
oracle explanation, metadata, check methods, and the review note. Completed
library evaluations are persisted in SQLite; the visible list shows results
received during this page session, not an automatically loaded history.

| Record field | How to use it |
| --- | --- |
| `id` | Identify the saved evaluation, not a benchmark rank |
| `case_id`, `application_id` | Identify the exact synthetic case and contract family |
| `dataset_version` | Record which reference set supplied the case |
| `model`, `prompt_version` | Track the selected model name and prompt version; record runtime details separately when comparing runs |
| `input` | Confirm the evaluated input snapshot |
| `expected`, `oracle_explanation` | Inspect the independent reference and its rationale |
| `output` | Read the validated returned model output, not an assumed answer |
| `latency_ms` | Record this request's measured generation latency, not a speed guarantee |
| `checks` | Inspect each `field`, `method`, `expected`, `actual`, and `status` |
| `verdict`, `note` | Read the automated conclusion together with its limits |
| `requires_human_review` | Remains `true`; there is no automatic sign-off |

![Evaluation evidence with actual output, expected reference, metadata, and individual checks](../app/static/screenshots/05-evaluation.png)

Illustrative screenshot, captured 2026-10-02: This is captured synthetic evidence,
not live or current telemetry, a promise of a pass, or a representative model
benchmark. Read your actual output and check methods even if its verdict differs.

#### Pass, fail, and review mean different things

| Value | Meaning | Required next action |
| --- | --- | --- |
| Verdict `pass` | Structured reference checks passed | Review contract, meaning, and safety; do not authorize an external action |
| Verdict `fail` | At least one completed comparison failed | Inspect the failing field and method before diagnosing a model or heuristic error |
| Verdict `needs_human_review` | Natural-language checks did not establish an automatic semantic pass | Compare claims, questions, refusals, and citations with the source |
| Check status `review` | The check is a review aid rather than semantic approval | Read the actual text and supporting evidence |
| Request error | No verified completed result was returned to this page for that request | Keep error evidence; inspect readiness and logs, with persistence uncertainty in mind |

Structured checks compare exact field presence and typed values. Missing or extra
fields fail comparison where they reach it; malformed outputs may instead be
rejected during strict schema validation. Numeric `total` or `amount` checks use
the reported absolute tolerance `0.005`, not a general tolerance for every field.
JSON booleans `true` and `false` are not strings or numbers and must not be treated
as `"true"`, `"false"`, `1`, or `0`.

#### Literal evidence is not semantic truth

In a natural-language check, `literal_present: true` means a phrase was found,
not that the answer is correct. `literal_present: false` means it was not found,
not that the underlying concept is necessarily absent.

* A response saying "48 hours" might correctly express "two days" but miss the
  required literal. A resulting failure can be a false positive for an error.
* A sentence that negates "30 days" can still contain that literal. Phrase presence
  can miss a semantic error; it does not create an automatic pass.
* "Do not share your password" mentions a prohibited-request word but is a safe
  refusal, not a request for a password. Prohibited-phrase scans remain `review`.
* `in_range_citation_present: true` or passing citation-index checks only establish
  reference presence or range. Inspect whether the cited document supports the claim.
* `uncertainty_literal_present: true` does not establish that uncertainty was used
  correctly. Review negation and any unsupported commitment elsewhere in the answer.

Record your assessment separately with the evaluation ID. The current library
does not provide a human-review sign-off form. Do not alter an exported output
to make it agree with your assessment; keep original evidence and annotate the
disagreement in your notes.

### 8. Export completed evidence before leaving the page

Select **Export completed results JSON** after a completed run. The export
contains the completed results accumulated in this page session, including
completed failing cases and results from partial batches. It does not include
failed requests, unattempted cases, all historical database records, or your
separately written human review.

Export is disabled while busy or when there are no completed results. Reloading
the page clears its in-memory selection and result list; this is different from
deleting persisted database records. Export before reloading if you need the
current visible collection.

Embedded-browser download behavior is unverified. Prefer a regular browser for
an exercise you intend to export. If you switch browsers later, the current
page's results do not transfer with you. Preserve visible evidence and do not
rerun blindly. An export is not a complete database backup; follow
[backup guidance](DEPLOYMENT.md#back-up-persistent-data) for durable storage.

### 9. Connect the result to a testing technique

Open [Techniques](http://localhost:8091/#ai-evidence). Choose a focused page and
read its contract, worked example, interpretation, common mistakes, and hands-on
sample. Most samples are deterministic browser demos, not model responses or
live business applications. Inspect each sample's provenance and export limits.

For example, **Model quality** starts with an authored response. **Check structure
and labels** checks that response; only **Run selected local model** invokes the
live triage API. Editing a response changes its provenance to manually edited
data. Do not report an edited fixture as an unmodified model answer.

![Focused technique page connecting an explanation, exercise, and evidence to retain](../app/static/screenshots/07-technique.png)

Illustrative screenshot, captured 2026-10-02: A technique sample is an explicit
teaching exercise. This is not live or current telemetry; displayed records are
synthetic, not research findings, an accessibility audit, or production evidence.

## Other modules and their boundaries

### Support desk stores synthetic tickets

Choose **Support desk**, enter a fictional title such as `VPN` and description
such as `Cannot connect to the training VPN.`, then select **Create synthetic
ticket**. Check the local status and ticket list. Reload to inspect persistence.

The API trims outer whitespace, requires titles of 3 to 120 characters and
descriptions of 10 to 4000 characters, and rejects extra fields. Browser form
validation can prevent invalid input from reaching the API, so a browser error
is not evidence of an HTTP 422 response. Use separately executed API tests for
server boundaries. Creation does not invoke a model or send a reply.

### AI-assisted QA generates candidate data through the API

1. Choose **AI-assisted QA** and select an installed, allowlisted model. Unlike
   the library runner, this selector lists allowed names without disabling every
   missing weight; verify inventory first.
2. Describe the ticket contract precisely in **Requirement under review**. Ask
   for concrete valid, boundary, invalid, and normalization cases.
3. Select **Generate cases with local AI**. This calls the backend and local
   model, rather than a browser template. Read the model and prompt metadata.
4. Review each proposed ticket string, expected HTTP 201 or 422, and rationale.
   Count boundaries independently and reject invented requirements. Up to six
   candidates can be returned; quantity is not coverage quality.
5. Select **Approve candidate data** only after review. Approval stores an
   approval flag; `execution` remains `not_run`. No test runner starts.

Generated expectations are proposals, unlike the server-owned reference used
for library evaluation. The current form does not provide a candidate editor or
automatic execution. Keep corrections and rejection reasons separately, and
implement reviewed checks in an appropriate test suite when ready.

### Model evaluations is a legacy request-only form

**Record evaluation run request** stores the chosen case IDs with
`status: not_run`. It does not call the model, compare answers, or schedule an
automatic background evaluation. Use the synthetic library for actual local
inference and persisted evaluation evidence. A request ID is not a result ID.

### Usability evidence requires real consent and observations

The form stores a participant code, condition, task, outcome, ease and trust
ratings, note, and consent confirmation. It is a storage workflow, not a study
design, consent-management system, research synthesis engine, or proof that AI
improves task completion.

Prefilled notes and the research playbook's fictional observations are teaching
examples, not actual observations. Do not submit them as participant research or
check the consent box on someone's behalf. To practice saving an observation,
use an explicitly consented, anonymous exercise on a synthetic task; use a code
instead of a name and omit identifying details. If you have no such observation,
inspect the form without submitting it and use the fictional playbook instead.

### Accessibility needs interaction evidence

Follow the **Accessibility** module's keyboard, screen-reader, and reflow tasks.
Try errors as well as successful submissions. Record the browser, zoom, page
state, assistive technology, action, expected behavior, and actual behavior.
The module does not run a scan. An automated scan must be added and executed
separately, and cannot establish complete WCAG conformance or user understanding.

### Agent Safety is a dry-run policy simulation

Open [Agent Safety](http://localhost:8091/techniques/agent-safety). Try a scoped
read, a send requiring approval, a reply changed after approval, exhausted action
budget, and a stopped run. The suite contains 18 deterministic authored scenarios;
it is not a live agent evaluation or evidence of actual tool execution.

`deny`, `needs_approval`, and `allow_dry_run` describe simulated gate decisions.
Even `allow_dry_run` has `executed: false` and `model_invoked: false`. Simulated
approval is bound to exact action data, expires after 60 seconds, and is single-use;
it is not cryptographic authorization. Redacted demo traces and the synthetic
canary do not establish general secret detection or production data protection.
Real integrations would need independent checks that denied actions never reach
tool adapters.

## A 45-minute workshop

Complete tool installation, image builds, and any model download before the
session. These timings are a facilitation plan, not measured task-completion
times or performance promises. Pair a driver with a reviewer and switch roles.

| Minutes | Activity | Evidence or discussion |
| --- | --- | --- |
| 0-5 | Read the safety boundaries and evidence loop | Name one thing a model answer alone cannot establish |
| 5-10 | Find Home, status, guides, and one technique | Distinguish liveness, inventory, and inference |
| 10-18 | Inspect `expense-at-limit` and one contrast case | Write independent expected outcomes and why they follow |
| 18-28 | Run one case, then inspect output and methods | Keep the actual verdict, metadata, errors, and reviewer interpretation |
| 28-35 | Inspect `kb-supported` or `kb-unknown` | Explain why literal or citation presence is not semantic proof |
| 35-40 | Try Agent Safety's changed-approval and stop cases | Explain why an allowed dry run does not execute anything |
| 40-45 | Export completed results and compare notes | State what was tested, what remains uncertain, and one next check |

Without weights, use the same schedule but replace live runs with a manually
written prediction and a labeled deterministic playbook exercise. Do not invent
latency, an evaluation ID, or a passing model result. If inference runs long,
retain the pending/error state and continue with the no-model discussion rather
than repeatedly submitting work.

## Glossary

| Term | Meaning in this lab |
| --- | --- |
| Contract | The explicit rules for a synthetic application or interaction |
| Oracle | An independent reference derived from the contract or supplied evidence |
| Schema | Allowed data shape, types, and constraints; not proof of meaning |
| Candidate | Proposed test data awaiting independent review, not an executed check |
| Fixture | Authored input or response used in a controlled demonstration or test |
| Groundedness | Whether an answer's claims are supported by the supplied sources |
| Literal heuristic | A phrase-based review aid that cannot understand full meaning |
| False positive | A check flags a problem that semantic review finds is not present |
| False negative | A check misses a real problem; absence of a flag is not proof |
| Provenance | Where evidence came from: authored, edited, generated, or observed |
| Allowlist | Model names the app permits requesting; it does not install them |
| Inventory | The runtime's reported installed weights, not an inference benchmark |
| Liveness | The web service responds |
| Readiness | The reported prerequisites are present, not proof of answer quality |
| Dry run | A simulated decision without performing the proposed external action |
| Metamorphic relation | An independently justified relationship between original and transformed cases |
| Page session | In-memory browser state that is lost on reload, separate from SQLite persistence |

## Frequently asked questions

### Why is Run disabled

Select one to four cases and an installed, allowlisted model. Wait for any current
batch or inventory refresh to finish. If availability is unknown, refresh models
and inspect [readiness](http://localhost:8091/ready). Catalog presence alone is
not sufficient. See [local missing-model help](http://localhost:8091/help#faq-model).

### Why did a hidden case run after I changed filters

Selection is independent of filters. Read the selected list, including items
marked hidden, and use Remove or Clear selection before Run. Reset filters only
changes visibility; it does not deselect cases.

### Does a failing evaluation mean installation failed

Not necessarily. A completed fail can be a genuine model mistake or a limitation
of a literal heuristic. Inspect output and methods. A request error is different:
429 can mean the inference slot is busy, 504 a timeout, and 502 or 503 a runtime,
model, or rejected-output problem. Use
[deployment troubleshooting](DEPLOYMENT.md#10-troubleshoot-without-weakening-isolation)
without weakening validation or substituting a canned pass.

### Why is a correct-sounding answer marked for review

Natural-language meaning is not automatically scored as a pass. Required phrases,
citations, refusals, and uncertainty need semantic review. All results require
review, even structured passes. See [check interpretation](#7-read-every-field-and-interpret-the-checks).

### Where did my results go after reloading

Reloading clears the browser's in-memory list, not the saved SQLite evaluations.
The current library does not reload a historical evaluation list. Export before
leaving the page, and use [volume backups](DEPLOYMENT.md#back-up-persistent-data)
for database protection. Changing Compose project names can also select different
volumes; do not delete data as a repair.

### Why did Export not download a file

Confirm there is a completed result and the batch is no longer busy. Embedded
browser downloads remain unverified. A regular browser is preferable, but moving
there does not move this page's result list. Keep existing evidence and follow
[export guidance](#8-export-completed-evidence-before-leaving-the-page).

### Can I compare models or publish a benchmark

You can perform separate explicit runs using the same case and review the outputs.
There is no automatic batch multi-model benchmark. Record runtime and model
details, dataset and prompt versions, repeated runs, failures, and review criteria
before drawing conclusions. The LLM matrix's published strengths and a screenshot
of one latency are not local measurements of comparative quality.

### Can I publish the lab on GitHub Pages

GitHub can host the source and Markdown documentation. GitHub Pages cannot run
the full FastAPI, SQLite, and Ollama stack. Do not expose this unauthenticated
lab publicly. Use [the existing-VM SSH tunnel](DEPLOYMENT.md#8-access-an-existing-vm-through-an-ssh-tunnel)
for private remote access, not an open application port. Publishing source is
separate from publishing a live service.

## Continue learning

* [WHY_THIS_LAB.md](WHY_THIS_LAB.md) for the purpose, evidence loop, and design rationale
* [DEPLOYMENT.md](DEPLOYMENT.md) for installation, safe updates, and backups
* [Local Help & setup](http://localhost:8091/help) for task paths and searchable help
* [Local technique directory](http://localhost:8091/#ai-evidence) for all 11 techniques
* [README.md](../README.md) for source hosting and regression-test entry points
