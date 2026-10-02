---
title: Deploy the Local AI Testing Lab
description: Step-by-step loopback-only Docker Compose deployment and existing-VM access
ms.date: 2026-10-02
ms.topic: how-to
---

## 1. Choose a safe deployment location

Use this ten-step path for a local installation. For a screenshot tour and
explanations of the controls after installation, open [USER_GUIDE.md](USER_GUIDE.md).
For the learning purpose and scope, read [WHY_THIS_LAB.md](WHY_THIS_LAB.md).
Run command blocks one at a time and stop when a step fails; a later command
does not repair an earlier failure automatically.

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

Checkpoint: choose a workstation or an existing privately accessed VM. Confirm
that you will use synthetic data, retain the loopback binding, and not open a
public application port. A GitHub repository URL is not a running lab URL.

## 2. Install prerequisites and clone the source

Install Git, Docker Engine or Docker Desktop, and Docker Compose v2. Use Linux
containers. On Windows, enable Docker Desktop's WSL2 backend and start Docker
Desktop before continuing. Node.js 22 is needed only for the JavaScript tests.
Host Python is not required for the container-based setup.

### Windows with PowerShell and Docker Desktop

1. Open the official [Git downloads page](https://git-scm.com/downloads), choose
  Windows, and use the installer matching your machine. Follow the installer
  prompts and your organization's software policy. Reopen your terminal afterward
  so it sees the new command path.
2. Check the supported OS and virtualization requirements on
  [Docker's Windows installation page](https://docs.docker.com/desktop/setup/install/windows-install/).
  If WSL is missing, follow [Microsoft's WSL installation instructions](https://learn.microsoft.com/en-us/windows/wsl/install).
  For the initial WSL installation, Microsoft directs you to right-click
  PowerShell and select **Run as administrator**, then install WSL yourself.
  Save work and complete a restart if the official setup requests it before
  continuing. Existing installations may need a WSL update rather than reinstalling.
3. Download the appropriate Docker Desktop Windows installer from that official
  page and open it. Select the WSL 2 backend when the installer offers a choice.
  Follow the installation prompts, reviewing license terms and organization
  requirements rather than assuming every commercial use is free.
4. Open **Start**, search for **Docker Desktop**, and launch it. Installation alone
  does not mean the Docker engine is running. In **Settings > General**, select
  **Use WSL 2 based engine** if that option is shown, then **Apply** or
  **Apply & restart**, depending on the version. Some installations enable this
  by default and do not show the option. See the
  [official WSL2 backend guide](https://docs.docker.com/desktop/features/wsl/).
5. Use Linux containers. If the Docker tray menu offers **Switch to Linux
  containers**, select it. If it offers **Switch to Windows containers**, the
  engine is already in Linux-container mode; do not switch away. If you intend
  to run commands inside a WSL distribution instead of PowerShell, configure
  **Settings > Resources > WSL Integration** according to the official guide.
  A separate Linux distribution is not required for the PowerShell route.
6. Open a normal PowerShell terminal for the remaining lab commands. From Windows
  Terminal, choose a PowerShell tab; from VS Code, choose **Terminal > New Terminal**
  and select PowerShell in the profile menu. Do not paste Bash-only commands
  into PowerShell. You do not need to install another Docker daemon inside WSL
  or install Ollama on the host for this Compose setup.

> [!IMPORTANT]
> Complete any administrator approval, operating-system restart, or credential
> prompt yourself through the trusted OS interface. Never paste passwords,
> passphrases, tokens, or API keys into chat, documentation, commands, or source
> files. This lab requires no hosted-model API key. On a managed computer, ask
> your administrator rather than bypassing installation restrictions.

### macOS with Docker Desktop

1. Install Git using the macOS route on the
  [official Git downloads page](https://git-scm.com/downloads).
2. Open [Docker's Mac installation page](https://docs.docker.com/desktop/setup/install/mac-install/)
  and choose the Apple silicon or Intel download matching **Apple menu > About
  This Mac**. Check the page's current macOS support requirements.
3. Open the downloaded disk image, drag Docker to **Applications**, then open
  Docker from **Applications**. Review the terms and setup prompts. Keep the
  installer mounted until installation finishes, following the official steps.
4. Wait for the engine to start and open a terminal. The shared command blocks
  below work in Bash and macOS's usual zsh; use only shell-specific blocks that
  match your terminal. Handle any trusted OS permission prompt locally.

### Linux with Docker Engine and the Compose plugin

1. Install Git through the distribution-specific route linked from
  [Git downloads](https://git-scm.com/downloads).
2. On [Docker Engine installation](https://docs.docker.com/engine/install/), select
  your actual distribution, such as Ubuntu, Debian, Fedora, or RHEL. Follow its
  supported package-repository procedure instead of mixing commands from
  different distributions or running an unreviewed convenience script.
3. Install the Compose plugin using the
  [official Linux Compose instructions](https://docs.docker.com/compose/install/linux/)
  if it was not installed with Engine. Use the integrated `docker compose`
  command, not the old standalone `docker-compose` command.
4. Ensure the daemon is started and your account has approved access. Follow
  [Docker's Linux post-installation guidance](https://docs.docker.com/engine/install/linux-postinstall/)
  with your administrator. Docker-group membership grants root-level privileges;
  do not make the Docker socket world-writable or weaken access to fix a denial.
5. Open Bash in the intended checkout location. Complete any privileged package
  installation or authentication locally; do not share credentials.

### Check resources and tools

Start with 4 CPUs, 8 GB of memory allocated to Docker, and 10 GB of free disk.
These are suggested starting resources, not certified minimums. Larger models
need more memory and disk. Allow approximately 1 GB for the default model
download, plus images, build caches, and persisted data.

Docker's supported OS requirements are separate from these lab suggestions. Use
**Settings > Resources** where available; WSL2 resource controls can instead
depend on the WSL configuration described in Docker's documentation. Do not
expect identical memory sliders on every backend. Leave resources for the host.
For optional JavaScript tests, obtain Node.js 22 from the
[official Node.js downloads](https://nodejs.org/en/download).

The following commands work in PowerShell or Bash:

```text
git --version
docker version
docker compose version
```

Checkpoint: Git and Compose print version information, and Docker reports both
client and server information without a daemon-connection error. Compose v2 is
the documented baseline. If Docker is not reachable, return to the platform
steps above; do not clone repeatedly as a repair.

### Clone once and enter the repository root

In your chosen parent folder, run:

```text
git clone https://github.com/KrishnaDistributedcomputing/local-ai-testing-lab.git
cd local-ai-testing-lab
```

Already have a checkout? Open that folder instead of cloning over it. In VS Code,
use **File > Open Folder**, choose the repository, then **Terminal > New Terminal**.
Check that [compose.yaml](../compose.yaml), [Dockerfile](../Dockerfile), and
[README.md](../README.md) are at the root you opened, not a parent directory.

Run subsequent Compose commands from this directory. Initial builds, image
pulls, and model provisioning require internet access.

Checkpoint: the clone completed successfully, your terminal is in the repository
root, and the expected files are visible. Keep using this checkout and Compose
project for setup, runtime, and backups.

## 3. Review optional configuration

Defaults work without a local environment file. To change non-secret settings,
copy [.env.example](../.env.example) once, without overwriting existing settings.

PowerShell:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Bash:

```bash
if [ ! -e .env ]; then cp .env.example .env; fi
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

Checkpoint: the command returns to the prompt without validation errors. This
validates configuration; it does not build images, install weights, or test
inference. Keep the default port and model for your first run unless you need
an explicit override. The optional copy preserves an existing settings file.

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

Checkpoint: the build finishes successfully and returns to the prompt. Download
progress or a cached layer alone is not completion. If a package or certificate
error appears, resolve it before proceeding; the browser cannot use an image
that did not build.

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

Checkpoint: setup reports successful completion for the requested model and
exits successfully. The runtime services are still stopped until step 6. A model
listed in the catalog is not a substitute for this checkpoint.

For a deliberate no-model introduction, skip provisioning and continue to step 6;
readiness will remain incomplete and model actions will not work. You can still
inspect contracts and run deterministic browser demonstrations. Follow
[the no-model user path](USER_GUIDE.md#explore-without-a-model), then return here
with writers stopped when you want real inference.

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

Checkpoint for the real-model path: `app`, `edge-proxy`, and `ollama` are running;
the app's liveness health check is healthy; the home page loads; and readiness
returns `status: ready` with its required components true. A deliberate no-model
setup can serve the page while readiness returns 503 for missing weights. Read
the reported components rather than treating either screenshot below as evidence
about your machine.

![Lab home navigation and title after opening the local browser address](../app/static/screenshots/01-home.png)

Illustrative screenshot, captured 2026-10-02: Home is the browser entry point,
not live or current telemetry. Any displayed records are synthetic; current
navigation and runtime state can differ.

![Deployment status component view for local application and model readiness](../app/static/screenshots/02-readiness.png)

Illustrative screenshot, captured 2026-10-02: check each component in your own
session. This is not live or current telemetry; any displayed records are
synthetic. Inventory presence does not establish successful inference.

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

Checkpoint: a completed evaluation has a saved record ID, actual output, version
metadata, and individual checks you can inspect. It may honestly pass or fail;
the checkpoint is observed completion and review, not a predetermined verdict.
A request error does not satisfy it. Follow the
[user guide's result interpretation](USER_GUIDE.md#7-read-every-field-and-interpret-the-checks)
for booleans, literal false positives, citations, and human-review limits.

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

Checkpoint: your workstation's local URL reaches the VM's lab through the open
SSH tunnel, while the remote app remains loopback-only. Recheck liveness and
readiness through that URL. When SSH closes, tunnel access ends. Workstation-only
installations can skip this step; no tunnel is needed for their own loopback port.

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

Test checkpoint: both suites finish successfully, with no failing checks. These
are offline regression results, not a live-model benchmark or a usability study.
Do not describe tests as passed if you only built the test image.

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

Update checkpoint: the intended revision is present, the recreated services are
running, readiness has been rechecked, and a fresh real case has been inspected.
Preserve failures for investigation rather than resetting local data.

### Stop without removing volumes

```text
docker compose down
```

> [!CAUTION]
> Never append `-v` unless you intentionally want to delete the application's
> database and downloaded model weights.

Stop checkpoint: the Compose services have stopped and their containers are
removed, while named data volumes remain. The browser being unavailable after
this command is expected. Restart later with the same project's startup command.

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

Backup checkpoint: you have a private copy made while writers were stopped,
recorded project/volume identities and revision, and a tested restoration path.
A downloaded browser-session export alone does not meet this checkpoint.

## 10. Troubleshoot without weakening isolation

### Quick troubleshooting index

Choose the symptom, then return to the indicated setup step. The local help links
work only if the portal is reachable; this document remains available offline.

| Symptom | First check | Detailed help |
| --- | --- | --- |
| Command not found or Docker daemon unavailable | Tool checks and Linux-container mode | [Step 2](#2-install-prerequisites-and-clone-the-source) |
| Browser unreachable or port conflict | Whole stack, proxy, and `HOST_PORT` | [Step 6](#6-start-the-whole-stack-and-check-readiness) |
| Ready returns 503 or model list is empty | Readiness components, weights, and allowlist | [Step 5](#5-provision-the-default-model-with-runtime-writers-stopped) |
| Package download or image build fails | Approved network and certificate configuration | [Step 4](#4-build-the-application-image) |
| Model download fails | Disk, download access, compatibility, and stopped writers | [Step 5](#5-provision-the-default-model-with-runtime-writers-stopped) |
| Inference returns 429, 502, 503, or 504 | Recent app/Ollama logs and readiness | [Request diagnosis](#diagnose-from-status-and-logs) |
| Completed case fails or needs review | Actual output and each comparison method | [User-guide interpretation](USER_GUIDE.md#7-read-every-field-and-interpret-the-checks) |
| Export does not download | Completed page-session results and browser support | [Export guidance](USER_GUIDE.md#8-export-completed-evidence-before-leaving-the-page) |
| Saved data seems missing | Project name and volume identities | [Backup guidance](#back-up-persistent-data) |
| VM access fails | Existing SSH access and local forwarding | [Step 8](#8-access-an-existing-vm-through-an-ssh-tunnel) |

### Diagnose from status and logs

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

Troubleshooting checkpoint: identify which layer failed, apply a scoped fix,
then repeat the relevant checkpoint. If unresolved, keep the sanitized error,
service status, non-secret configuration, and reproduction steps; do not claim
success, disable validation, remove volumes, or expose a public port.

Continue with [USER_GUIDE.md](USER_GUIDE.md) for the full screenshot tour and
[local Help & setup](http://localhost:8091/help) for searchable task guidance.
