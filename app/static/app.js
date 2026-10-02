import {renderDataset} from './library-ui.mjs?v=20261001-library-1';

const byId = (id) => document.querySelector(`#${id}`);

async function request(path, body) {
  const response = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const payload = await response.json();
  if (!response.ok) throw new Error(typeof payload.detail === 'string' ? payload.detail : 'The request could not be completed.');
  return payload;
}

function announce(id, message, isError = false) {
  const target = byId(id);
  target.textContent = message;
  target.classList.toggle('error', isError);
}

function item(label, value) {
  const row = document.createElement('li');
  row.textContent = `${label}: ${value}`;
  return row;
}

function statusTile(label, healthy, detail) {
  const tile = document.createElement('article');
  tile.className = `health-tile ${healthy ? 'healthy' : 'needs-attention'}`;
  const title = document.createElement('h3'); title.textContent = label;
  const state = document.createElement('p'); state.className = 'state'; state.textContent = healthy ? 'Available' : 'Needs attention';
  const explanation = document.createElement('p'); explanation.textContent = detail;
  tile.append(title, state, explanation);
  return tile;
}

async function loadRuntimeStatus() {
  const summary = byId('runtime-summary');
  const grid = byId('health-grid');
  try {
    const [healthResponse, readyResponse, configResponse] = await Promise.all([fetch('/health'), fetch('/ready'), fetch('/api/config')]);
    const health = healthResponse.ok ? await healthResponse.json() : {status: 'unavailable'};
    const readiness = await readyResponse.json();
    const config = configResponse.ok ? await configResponse.json() : {default_model: 'unknown'};
    const components = readiness.components || readiness.detail?.components || {};
    summary.textContent = readyResponse.ok ? `Ready for local use with ${config.default_model}.` : 'The app is live, but model readiness needs attention.';
    grid.replaceChildren(statusTile('Application', health.status === 'live', 'Local web service.'), statusTile('Database', components.database === true, 'Synthetic data storage.'), statusTile('Ollama', components.ollama === true, 'Local inference runtime.'), statusTile('Default model', components.default_model_installed === true, `${config.default_model} in local inventory.`));
  } catch (_) { summary.textContent = 'The deployment status could not be loaded.'; grid.replaceChildren(statusTile('Application', false, 'No response available.')); }
}

async function loadTickets() {
  const response = await fetch('/api/tickets');
  const tickets = await response.json();
  const list = byId('tickets');
  list.replaceChildren(...tickets.map((ticket) => item(`#${ticket.id}`, `${ticket.title} (${ticket.status})`)));
}

async function loadDataset() {
  try {
    const response = await fetch('/api/dataset', {cache: 'no-store'});
    if (!response.ok) throw new Error('Dataset unavailable');
    renderDataset(await response.json());
  } catch (_) {
    byId('dataset-version').textContent = 'Dataset unavailable';
    byId('library-count').textContent = 'Cases could not be loaded. Reload the page to retry.';
    announce('library-status', 'Library evaluation is unavailable until the dataset loads.', true);
  }
}

byId('ticket-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
  try { await request('/api/tickets', data); form.reset(); announce('desk-status', 'Synthetic ticket created locally.'); await loadTickets(); } catch (error) { announce('desk-status', error.message, true); }
});

byId('plan-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = 'Generating with local model...'; announce('qa-status', 'Generating structured test candidates locally. This may take up to the configured model timeout.');
  try { const plan = await request('/api/plans', Object.fromEntries(new FormData(form))); renderPlan(plan); announce('qa-status', `Local model ${plan.model} proposed ${plan.cases.length} cases. Review all inputs and expected statuses.`); } catch (error) { announce('qa-status', error.message, true); }
  finally { button.disabled = false; button.textContent = 'Generate cases with local AI'; }
});

async function loadQAModels() {
  const select = byId('qa-model');
  try {
    const config = await (await fetch('/api/config')).json();
    select.replaceChildren(...config.allowed_models.map((model) => { const option = document.createElement('option'); option.value = model; option.textContent = model; option.selected = model === config.default_model; return option; }));
  } catch (_) {
    const option = document.createElement('option'); option.value = ''; option.textContent = 'Local model configuration unavailable'; select.replaceChildren(option);
  }
}

function renderPlan(plan) {
  const region = byId('plan-result'); region.hidden = false; region.replaceChildren();
  const heading = document.createElement('h3'); heading.textContent = `Candidate plan #${plan.id}`;
  const metadata = document.createElement('p'); metadata.textContent = `${plan.note} Model: ${plan.model}; generator: ${plan.prompt_version}; latency: ${plan.latency_ms} ms.`;
  const list = document.createElement('ol');
  plan.cases.forEach((testCase) => {
    const entry = document.createElement('li');
    const title = document.createElement('h4'); title.textContent = testCase.title;
    const input = document.createElement('pre'); input.textContent = JSON.stringify({title: testCase.ticket_title, description: testCase.ticket_description}, null, 2);
    const expected = document.createElement('p'); expected.textContent = `Expected POST /api/tickets status: ${testCase.expected_status}`;
    const rationale = document.createElement('p'); rationale.textContent = `Why this case matters: ${testCase.rationale}`;
    entry.append(title, input, expected, rationale); list.append(entry);
  });
  const approve = document.createElement('button'); approve.type = 'button'; approve.textContent = 'Approve candidate data';
  approve.addEventListener('click', async () => { try { await request(`/api/plans/${plan.id}/approve`, {}); approve.disabled = true; announce('qa-status', 'Candidate data approved. No tests were executed.'); } catch (error) { announce('qa-status', error.message, true); } });
  region.append(heading, metadata, list, approve);
}

byId('evaluation-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = new FormData(event.currentTarget); const caseIds = form.getAll('case_ids');
  if (!caseIds.length) { announce('eval-status', 'Select at least one teaching case.', true); return; }
  try { const evaluation = await request('/api/evaluations', {case_ids: caseIds}); const region = byId('evaluation-result'); region.hidden = false; region.replaceChildren(); const heading = document.createElement('h3'); heading.textContent = `Evaluation request #${evaluation.id}`; const text = document.createElement('p'); text.textContent = `${evaluation.status}: ${evaluation.note}`; region.append(heading, text); announce('eval-status', 'Evaluation request saved. No model output has been claimed.'); } catch (error) { announce('eval-status', error.message, true); }
});

byId('observation-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = new FormData(event.currentTarget); const data = Object.fromEntries(form); data.success = data.success === 'true'; data.ease = Number(data.ease); data.trust = Number(data.trust); data.consent_confirmed = true;
  try { const observation = await request('/api/observations', data); announce('ux-status', `Observation #${observation.id} saved with consent confirmation.`); } catch (error) { announce('ux-status', error.message, true); }
});

function showModule(id) {
  if (!['desk', 'qa', 'eval', 'ux', 'a11y'].includes(id)) return;
  document.querySelectorAll('.module').forEach(section => { section.hidden = section.id !== id; });
  document.querySelectorAll('[data-module]').forEach(button => {
    if (button.dataset.module === id) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}
function restoreModule() {
  const id = window.location.hash.slice(1);
  showModule(id);
  const target = document.getElementById(id);
  if (target?.classList.contains('module')) target.scrollIntoView({block: 'start'});
}
document.querySelectorAll('[data-module]').forEach(button => button.addEventListener('click', () => {
  showModule(button.dataset.module);
  window.location.hash = button.dataset.module;
}));
window.addEventListener('hashchange', restoreModule);
restoreModule();
byId('refresh-status').addEventListener('click', loadRuntimeStatus);
loadTickets(); loadRuntimeStatus(); loadDataset(); loadQAModels();
