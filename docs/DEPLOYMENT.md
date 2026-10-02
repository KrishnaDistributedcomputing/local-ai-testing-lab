---
title: Deploy the Local AI Testing Lab
description: Step-by-step loopback-only Docker Compose deployment and existing-VM access
ms.topic: how-to
---

## 1. Choose a safe deployment location

The public repository is
[KrishnaDistributedcomputing/local-ai-testing-lab](https://github.com/KrishnaDistributedcomputing/local-ai-testing-lab).
GitHub provides source hosting and CI, not live application hosting. GitHub Pages
is incompatible with the full lab: it cannot run FastAPI, SQLite, or Ollama.
The [GitHub Actions CI workflow](../.github/workflows/ci.yml) runs on pushes to
`main` and pull requests, builds the application, and runs the full offline,
mocked test suites. It does not deploy the lab or download models.

Run the lab on your workstation or an existing Linux VM with Docker. This guide
does not provision cloud resources. For a VM, perform steps 2 through 7 on the VM
and use the SSH tunnel in step 8 to reach its loopback port.

> [!WARNING]
> The lab has no authentication and is for synthetic teaching exercises only.
> Keep host publishing on `127.0.0.1`. Never change the host binding to
> `0.0.0.0`, open a public lab port, or expose Ollama directly. Do not enter
> secrets, personal data, or real financial information.

The `edge-proxy` publishes loopback port 8091 and forwards to `app`. Ollama has
no host-published ports and attaches only to the internal runtime network.
The app is dual-homed on the runtime and edge networks, so the full stack is
not egress-isolated. Pinned dependencies and container restrictions are not
production security certification.

## 2. Install prerequisites and clone the source

Install Git, Docker Engine or Docker Desktop, and Docker Compose v2. Use Linux
containers. On Windows, enable Docker Desktop's WSL2 backend and start Docker
Desktop before continuing. Node.js 22 is needed only for the JavaScript tests.
Host Python is not required for the container-based setup.

Start with 4 CPUs, 8 GB of memory allocated to Docker, and 10 GB of free disk.
These are suggested starting resources, not certified minimums. Larger models
need more memory and disk. Allow approximately 1 GB for the default model
download, plus images, build caches, and persisted data.

The following commands work in PowerShell or Bash:

```text
git --version
docker version
docker compose version
git clone https://github.com/KrishnaDistributedcomputing/local-ai-testing-lab.git
cd local-ai-testing-lab
```

Run subsequent Compose commands from this directory. Initial builds, image
pulls, and model provisioning require internet access.

## 3. Review optional configuration

Defaults work without a local environment file. To change non-secret settings,
copy [.env.example](../.env.example) once, without overwriting existing settings.

PowerShell:

```powershell
Copy-Item .env.example .env
```

Bash:

```bash
cp .env.example .env
```

Important settings in [compose.yaml](../compose.yaml):

* `HOST_PORT` defaults to `8091`; it changes the loopback port, not the bind address.
* `DEFAULT_MODEL` and `MODELS_TO_PULL` default to `qwen2.5:1.5b`.
* `ALLOWED_MODELS` controls selectable names, not weight installation.
* `OLLAMA_IMAGE` defaults to `ollama/ollama:0.5.4`.
* `LLM_TIMEOUT_SECONDS` defaults to `180`; CPU inference may be slow.
* `LLM_QUEUE_TIMEOUT_SECONDS` defaults to `2`; concurrent requests can be rejected.

`APP_PORT` in the example is not the browser-facing port in the current Compose
configuration. Use `HOST_PORT`. Keep all examples below consistent if you change it.

The catalog is not a compatibility guarantee. Some listed models require a newer
Ollama runtime than the pinned default. Check runtime compatibility and resources
before explicitly selecting an image and provisioning additional models.
`MODELS_TO_PULL` is space-separated; `ALLOWED_MODELS` is comma-separated. Ensure
your default model is both installed and allowlisted.

Do not commit local environment overrides, credentials, SQLite databases, model
weights, or exported reports. Validate the resolved configuration:

```text
docker compose config --quiet
```

## 4. Build the application image

```text
docker compose build app
```

If your organization requires an approved HTTPS Python package index, replace
the placeholder below with its approved URL:

```text
docker compose build --build-arg PIP_INDEX_URL=https://YOUR_APPROVED_PACKAGE_INDEX/simple/ app
```

Do not put credentials in the URL, build arguments, shell history, or repository.
Do not disable TLS verification or add trusted-host exceptions to bypass errors.
Resolve certificate and proxy requirements through your organization's approved
configuration. The test image also accepts the `PIP_INDEX_URL` build argument.

## 5. Provision the default model with runtime writers stopped

> [!IMPORTANT]
> Stop `app` and `ollama` before every provisioning run, including later model
> additions. The setup container and runtime Ollama share the same model volume;
> never run both writers together.

```text
docker compose stop app ollama
docker compose --profile setup run --rm model-pull
```

`model-pull` starts its own temporary Ollama server on the provisioning-only
network, downloads the requested weights into `model-data`, then exits. It does
not use the runtime Ollama service. Wait for successful completion before starting
the runtime services. If provisioning fails, fix it and repeat this step.

Only the setup profile installs weights. Ordinary startup and browsing the model
catalog do not download models. By default, setup installs only `qwen2.5:1.5b`,
not every catalog entry. Stop writers again before rerunning setup after any
model or runtime configuration change.

## 6. Start the whole stack and check readiness

```text
docker compose up -d
docker compose ps
```

Start the whole stack, not only `app`: starting `app` alone does not start the
`edge-proxy` that serves the browser port. Setup and test services remain inactive
unless their profiles are explicitly requested.

Open <http://localhost:8091>. Check both endpoints in your browser:

* <http://localhost:8091/health> reports application liveness, not inference readiness.
* <http://localhost:8091/ready> reports readiness components, including database,
  static assets, Ollama access, and default-model inventory.

For a VM, establish step 8's tunnel first. A successful liveness check or a healthy
container does not prove the model is installed. Readiness checks inventory, not
model answer quality or successful inference; complete step 7 as well.

## 7. Run a real library case and inspect the saved result

The library contains 6 applications and 42 synthetic cases, alongside 11 testing
techniques. Use an explicit library run to test local inference:

1. Open the synthetic test library and search for `expense-at-limit`.
2. Inspect its input, expected reference, application contract, and explanation.
3. Select the case and choose the installed `qwen2.5:1.5b` model. Refresh model
   availability if needed.
4. Select **Run selected cases with local model** and wait for the response.
5. Inspect the actual output, not only the verdict. Completed evaluations are
   persisted with `id`, `case_id`, `application_id`, `dataset_version`, `model`,
   `prompt_version`, `input`, `expected`, `oracle_explanation`, `output`,
   `latency_ms`, `checks`, `verdict`, and `note`.
6. Review each check's `field`, `method`, `expected`, `actual`, and `status`.
   Compare the result with the synthetic contract and record your human assessment.

The model receives the application contract and case input, not the expected
reference or oracle explanation. Strict structured checks compare the returned
output afterward. A pass covers those checks only; it is not semantic approval.
Natural-language heuristics can produce false positives and miss errors.
Models can return genuinely wrong answers: a completed run with a failing verdict
is an honest evaluation, not necessarily a deployment failure.

Human review is required. An expense decision is synthetic output; this lab does
not move money. Errors and incomplete requests are not passing results. If a
connection drops, persistence may be unknown; do not assume a retry is harmless.

Export completed results if needed. Download behavior in embedded browsers is
unverified; try a regular browser if no file appears. An export of the current
browser session is not a complete database backup.

## 8. Access an existing VM through an SSH tunnel

Keep the VM's Compose host binding on `127.0.0.1` and do not open port 8091 in its
public firewall or cloud security rules. Use your existing authenticated SSH
access; no cloud provisioning is needed here.

Run this on your workstation, replacing both placeholders:

```text
ssh -N -L 8091:127.0.0.1:8091 YOUR_SSH_USER@YOUR_VM_HOST
```

Keep that terminal open and browse to <http://localhost:8091> on your workstation.
The tunnel forwards your local port to the VM's loopback listener. Verify the SSH
host key through your normal trusted process. Do not enable SSH gateway forwarding.
If local port 8091 is already occupied, use a different local port and matching
browser URL; leave the remote port consistent with the VM's `HOST_PORT`.

## 9. Test, update, stop, and back up

### Run regression tests

Use Node.js 22 from the repository root, then build and run the full Python
regression suite in the test container:

```text
node --test tests/*.test.mjs
docker compose --profile tests build api-tests
docker compose --profile tests run --rm api-tests
```

The Python test service runs without network access. These tests do not need
downloaded weights or running Ollama and do not certify real-model accuracy.
Build-time dependency downloads still require network access. The
[CI workflow](../.github/workflows/ci.yml) builds the application and runs the full
offline, mocked test suites on pushes to `main` and pull requests, without
deployment or model provisioning.

### Update an existing deployment

Review incoming changes and back up data first. Preserve local configuration.
From the same checkout and Compose project, run:

```text
git pull --ff-only
docker compose build app
docker compose up -d --force-recreate app edge-proxy
```

If Git refuses the fast-forward, resolve local changes deliberately; do not reset
them blindly. Recheck readiness and a real case after updating. If an update
changes model requirements, repeat step 5 with writers stopped and then start the
whole stack. Rebuilding the app does not install or upgrade model weights.

### Stop without removing volumes

```text
docker compose down
```

> [!CAUTION]
> Never append `-v` unless you intentionally want to delete the application's
> database and downloaded model weights.

### Back up persistent data

`app-data` holds SQLite data; `model-data` holds model weights. Actual Docker
volume names depend on the Compose project name. The default project name is
`local-ai-testing-lab`, but `-p` or `COMPOSE_PROJECT_NAME` can override it. Use the
same project name for provisioning, startup, updates, backups, and recovery.

Finish any setup run, stop writers with `docker compose stop app ollama`, and
confirm no provisioning container is active. Identify the project's volumes
using `docker volume ls` and `docker volume inspect`, then use your approved
Docker-volume backup procedure to copy both volumes while writers remain stopped.
Do not copy a live SQLite file or changing model store. Keep backups private,
record the source revision and non-secret configuration, and test restoration
into an isolated project before relying on them. Resume with `docker compose up -d`.

## 10. Troubleshoot without weakening isolation

Inspect service status and recent logs:

```text
docker compose ps -a
docker compose logs --tail=100 app edge-proxy ollama
```

* If Docker is unreachable on Windows, start Docker Desktop, confirm Linux
  containers and WSL2, and check Docker's allocated memory and disk.
* If the browser cannot connect, start the whole stack with `docker compose up -d`.
  Confirm `edge-proxy` is running, `HOST_PORT` is correct, and no other process
  owns the port. For a VM, check the tunnel instead of opening a public port.
* If liveness works but readiness returns 503, inspect the readiness components.
  Confirm Ollama is running and the default weights were provisioned into the
  same project's model volume. Repeat step 5 with writers stopped if needed.
* If no models are selectable, refresh inventory and check installed weights,
  `ALLOWED_MODELS`, and the default name. Catalog presence alone installs nothing.
* If provisioning fails, check download access, disk space, runtime compatibility,
  and setup output. Never solve a network error by exposing runtime Ollama.
* If a package build fails, use an approved HTTPS index and trusted certificate
  configuration. Do not bypass TLS verification or embed package credentials.
* If inference returns 429, another request may occupy the local inference slot.
  Wait for it to finish before retrying. For 504, check CPU and memory pressure
  and the inference timeout. For 502 or 503, inspect runtime logs, model presence,
  compatibility, and rejected output; do not replace failures with canned passes.
* If natural-language checks look wrong, inspect actual text and the heuristic
  method. False positives and wrong model answers need human review, not a claim
  that every run must pass.
* If export does not download in an embedded browser, try a regular browser.
  Embedded-browser export remains unverified.
* If an update appears to lose data, check the Compose project name and volume
  selection before deleting anything. A different project can use empty volumes.

Sanitize logs and exports before sharing them. Keep the loopback binding and
internal Ollama topology intact during troubleshooting.
