---
title: Local AI Testing Lab
description: A local teaching lab for testing AI outputs with synthetic cases and human review
ms.date: 2026-10-02
---

## Local AI Testing Lab

Practice AI testing with 6 synthetic applications, 42 cases, and 11 testing
techniques. The lab combines a browser UI, FastAPI, SQLite, and local Ollama
inference. Expected references and oracle explanations stay out of library
inference prompts; strict automated checks compare actual outputs afterward.
Human review is required, including when structured checks pass.

* Explore testing techniques, playbooks, and synthetic application contracts
* Run selected library cases against an installed, allowlisted local model
* Inspect persisted outputs, checks, verdicts, model metadata, and latency
* Practice candidate test planning and review without executing financial actions
* Run regression tests without downloading model weights

> [!WARNING]
> This is an unauthenticated teaching lab, not a production service. Use synthetic
> data only. Keep host access bound to loopback; never publish it on `0.0.0.0` or
> expose it directly to the internet. No real money is moved.

## Why this lab was built

Fluent answers and valid JSON can still be wrong. The lab lets you practice the
evidence loop: define a contract, propose cases, review the oracle, run controlled
checks, inspect actual results, and retain evidence. AI helps explore possibilities;
it is not the authority on correctness. Software, model, security, usability, and
accessibility evidence remain separate. Read [docs/WHY_THIS_LAB.md](docs/WHY_THIS_LAB.md)
for the design rationale and implemented-versus-simulated scope.

## Getting started

* [docs/WHY_THIS_LAB.md](docs/WHY_THIS_LAB.md) explains the purpose and learning design.
* [docs/USER_GUIDE.md](docs/USER_GUIDE.md) provides a numbered screenshot tour, no-model and real-model paths, result interpretation, and a 45-minute workshop.
* [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) provides official installer links, platform-specific setup, ten steps with checkpoints, and troubleshooting.
* [Local Help & setup](http://localhost:8091/help) provides copyable instructions and searchable help after the stack is running; it does not run commands.

The localhost link opens your own machine, not a hosted lab. Without Docker or
weights, open [AI_Testing_Preview.html](AI_Testing_Preview.html) or
[AI_Testing_Field_Guide.html](AI_Testing_Field_Guide.html) locally for their
self-contained browser exercises. Portal and API-backed workflows need the stack.

![Local AI Testing Lab home navigation and title](app/static/screenshots/01-home.png)

Illustrative screenshot, captured 2026-10-02: a preview of the home page, not live
or current telemetry. Any displayed records are synthetic; navigation and runtime
state may differ in your checkout. The user guide contains the full screenshot tour.

## Source hosting is not live hosting

The public source repository is
[KrishnaDistributedcomputing/local-ai-testing-lab](https://github.com/KrishnaDistributedcomputing/local-ai-testing-lab).
GitHub hosts source and CI, not a running instance of this lab. GitHub Pages
cannot run the FastAPI backend, SQLite persistence, or Ollama. The
[GitHub Actions CI workflow](.github/workflows/ci.yml) runs on pushes to `main`
and pull requests, builds the application, and runs the full offline, mocked
test suites. It does not deploy the lab or download models.

## Quick start

Install Git and Docker with Compose v2 using Linux containers. On Windows,
use Docker Desktop with its WSL2 backend. A suggested starting allocation is
4 CPUs, 8 GB of Docker memory, and 10 GB of free disk, not a certified minimum.
The default model download is approximately 1 GB.

Run these commands in PowerShell or Bash:

```text
git clone https://github.com/KrishnaDistributedcomputing/local-ai-testing-lab.git
cd local-ai-testing-lab
docker compose config --quiet
docker compose build app
docker compose stop app ollama
docker compose --profile setup run --rm model-pull
docker compose up -d
docker compose ps
```

Do not skip stopping `app` and `ollama` before provisioning: setup starts its
own temporary Ollama server and writes the shared model volume. Only setup
installs the default `qwen2.5:1.5b` weights; starting the app does not download them.

Open <http://localhost:8091>, check <http://localhost:8091/health> and
<http://localhost:8091/ready>, then select `expense-at-limit` in the synthetic
library and run it with the local model. Inspect the actual result rather than
assuming a pass. Read [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for optional
configuration, readiness checks, an existing-VM SSH tunnel, updates, and backups.

## Tests and limits

Use Node.js 22 for JavaScript tests and the isolated test container for the full
Python regression suite:

```text
node --test tests/*.test.mjs
docker compose --profile tests build api-tests
docker compose --profile tests run --rm api-tests
```

Regression tests are not proof of live-model accuracy. Natural-language checks
are heuristics and can produce false positives; real models can give wrong
answers and honest failing results. Other catalog models may require a newer
Ollama runtime; an allowlist entry does not establish compatibility. Browser
export in embedded browsers is unverified; try a regular browser.

Pinned dependencies are not production certification. Ollama has no published
host port and uses the internal runtime network, but the app also joins the
edge network, so the entire stack is not fully egress-isolated.

## Stop without deleting data

```text
docker compose down
```

Never add `-v` unless you intend to delete the database and model volumes.
Do not commit local environment settings, databases, model weights, or reports.
