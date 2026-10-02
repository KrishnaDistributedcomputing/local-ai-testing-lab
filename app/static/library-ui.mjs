import {MAX_SELECTED_CASES, libraryCases, filterLibraryCases, selectLibraryCase, libraryModels, runLibraryCases} from './library-core.mjs?v=20261001-library-1';

const byId = id => document.getElementById(id);
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const printable = value => typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? '(not supplied)';
const block = (heading, value) => {
  const section = node('div'); section.append(node('h5', heading), node('pre', printable(value))); return section;
};
const disclosure = (title, content) => {
  const details = node('details'); details.append(node('summary', title), content); return details;
};
const verdictLabel = value => ({pass: 'Pass — structured rule checks only', fail: 'Fail — check failed', needs_human_review: 'Needs human review', review: 'Human review required'}[value] || 'Unknown — review required');

export function renderDataset(dataset) {
  const allCases = libraryCases(dataset);
  const state = {applicationId: 'all', selected: new Set(), busy: false, refreshing: false, models: [], results: [], attempt: 0};
  const filters = byId('dataset-filters');
  const cards = byId('dataset-cards');
  const modelSelect = byId('library-model');
  const status = (message, error = false) => {
    byId('library-status').textContent = message;
    byId('library-status').classList.toggle('error', error);
  };
  byId('dataset-version').textContent = `${dataset.version} / ${dataset.applications.length} apps / ${allCases.length} cases`;

  function visibleCases() {
    return filterLibraryCases(dataset, {applicationId: state.applicationId, tag: byId('library-tag').value, query: byId('library-search').value});
  }

  function syncControls() {
    const visible = new Set(visibleCases().map(({testCase}) => testCase.id));
    byId('library-selected-count').textContent = `${state.selected.size} of ${MAX_SELECTED_CASES} selected (kept across filters)`;
    byId('library-selected').replaceChildren(...[...state.selected].map(id => {
      const entry = allCases.find(({testCase}) => testCase.id === id);
      const li = node('li');
      const remove = node('button', `Remove ${id}`); remove.type = 'button'; remove.disabled = state.busy;
      remove.addEventListener('click', () => {
        if (state.busy) return;
        state.selected.delete(id); syncControls();
        byId('library-clear-selection').focus();
        status(`${id} removed. ${state.selected.size} cases selected.`);
      });
      li.append(node('span', `${entry.application.name} / ${id}${visible.has(id) ? '' : ' — hidden by current filters'}`), remove); return li;
    }));
    byId('library-selection-empty').hidden = state.selected.size > 0;
    cards.querySelectorAll('input[type="checkbox"]').forEach(input => {
      input.checked = state.selected.has(input.value);
      input.disabled = state.busy || (!input.checked && state.selected.size >= MAX_SELECTED_CASES);
    });
    filters.querySelectorAll('button').forEach(button => { button.disabled = state.busy; });
    for (const id of ['library-tag', 'library-search', 'library-reset', 'library-clear-selection']) byId(id).disabled = state.busy;
    modelSelect.disabled = state.busy || state.refreshing || !state.models.some(model => model.available);
    byId('library-refresh-models').disabled = state.busy || state.refreshing;
    byId('library-run').disabled = state.busy || state.refreshing || !state.selected.size || !state.models.some(model => model.available && model.name === modelSelect.value);
    byId('library-export').disabled = state.busy || !state.results.length;
    byId('library-run').textContent = state.busy ? 'Evaluating selected cases…' : 'Run selected cases with local model';
  }

  function renderCases() {
    const visible = visibleCases();
    filters.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.appId === state.applicationId)));
    byId('library-count').textContent = `${visible.length} of ${allCases.length} cases shown. ${visible.length ? '' : 'No matches. Reset filters to see all cases.'}`;
    cards.replaceChildren();
    let first = true;
    for (const application of dataset.applications) {
      const matches = visible.filter(entry => entry.application.id === application.id);
      if (!matches.length) continue;
      const card = node('article', undefined, 'dataset-card');
      card.append(node('h3', `${application.name} · ${matches.length} cases`), node('p', application.purpose), node('p', application.techniques.join(' / '), 'techniques'), disclosure('Application contract (synthetic assumptions)', node('p', application.contract)));
      const list = node('ul', undefined, 'library-case-list');
      for (const {testCase} of matches) {
        const li = node('li'); li.dataset.caseId = testCase.id;
        const label = node('label', undefined, 'check');
        const input = node('input'); input.type = 'checkbox'; input.value = testCase.id;
        input.setAttribute('aria-describedby', 'library-selection-help');
        input.addEventListener('change', () => {
          if (state.busy) { syncControls(); return; }
          const next = selectLibraryCase(state.selected, testCase.id, input.checked);
          state.selected = next.selected; syncControls();
          status(next.limited ? 'Select up to four cases. Remove one before adding another.' : `${state.selected.size} of four cases selected.`, next.limited);
        });
        label.append(input, node('span', `Select ${testCase.id}`));
        const pair = node('div', undefined, 'library-pair'); pair.append(block('Input sent to model', testCase.input), block('Expected reference (not sent)', testCase.expected));
        const content = node('div');
        const steps = node('ol');
        for (const step of testCase.test_steps || []) steps.append(node('li', step));
        const failures = node('ul');
        for (const failure of testCase.failure_modes || []) failures.append(node('li', failure));
        content.append(node('p', testCase.scenario, 'library-scenario'));
        content.append(pair, node('h5', 'Why this outcome?'), node('p', testCase.oracle_explanation));
        content.append(node('h5', 'Try this exercise'), steps, node('h5', 'Failure modes to watch for'), failures, node('h5', 'Explore a variation'), node('p', testCase.variation));
        const natural = Object.keys(testCase.expected).some(key => key === 'answer' || key === 'cite_document' || key.startsWith('must_'));
        content.append(node('p', natural ? 'Natural-language task: human semantic review required. Wording, grounding, citations, and safety cannot be approved by exact text matching.' : 'Structured task: compare typed fields and the reported numeric tolerance. A rule-check pass still requires human review.', 'library-review-note'));
        const details = disclosure(`${testCase.id} — inspect input and expected outcome`, content); details.open = first; first = false;
        li.append(label, node('p', `Tags: ${testCase.tags.join(' · ')}`, 'library-tags'), details); list.append(li);
      }
      card.append(list); cards.append(card);
    }
    syncControls();
  }

  filters.replaceChildren();
  for (const application of [{id: 'all', name: 'All applications'}, ...dataset.applications]) {
    const button = node('button', application.name); button.type = 'button'; button.dataset.appId = application.id;
    button.addEventListener('click', () => { if (!state.busy) { state.applicationId = application.id; renderCases(); } }); filters.append(button);
  }
  const tags = [...new Set(allCases.flatMap(({testCase}) => testCase.tags))].sort();
  for (const tag of tags) { const option = node('option', tag); option.value = tag; byId('library-tag').append(option); }
  byId('library-tag').addEventListener('change', renderCases);
  byId('library-search').addEventListener('input', renderCases);
  byId('library-reset').addEventListener('click', () => {
    if (state.busy) return;
    state.applicationId = 'all'; byId('library-tag').value = ''; byId('library-search').value = ''; renderCases();
  });
  byId('library-clear-selection').addEventListener('click', () => {
    if (state.busy) return;
    state.selected.clear(); syncControls(); status('Selection cleared. Filters unchanged.');
  });
  modelSelect.addEventListener('change', syncControls);

  async function refreshModels() {
    if (state.busy || state.refreshing) return;
    const previous = modelSelect.value;
    state.refreshing = true; syncControls();
    byId('library-model-status').textContent = 'Checking installed, allowlisted models…';
    try {
      const response = await fetch('/api/config', {cache: 'no-store', signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error('Model configuration unavailable.');
      const config = await response.json();
      state.models = libraryModels(config);
      modelSelect.replaceChildren(...state.models.map(model => {
        const option = node('option', `${model.name} — ${model.reason}`); option.value = model.name; option.disabled = !model.available; return option;
      }));
      const available = state.models.filter(model => model.available);
      const chosen = available.find(model => model.name === previous) || available.find(model => model.name === config.default_model) || available[0];
      if (chosen) modelSelect.value = chosen.name;
      else { const option = node('option', 'No installed, allowlisted model available'); option.value = ''; option.disabled = true; modelSelect.prepend(option); modelSelect.value = ''; }
      const inventoryUnavailable = !Array.isArray(config.inventory?.models) || config.inventory.error;
      byId('library-model-status').textContent = inventoryUnavailable ? 'Inventory unavailable. Evaluation is disabled; check local setup and refresh. No model is downloaded.' : `${available.length} installed, allowlisted model(s). Missing models are disabled. Weight presence does not guarantee inference compatibility. No model is downloaded.`;
    } catch (error) {
      state.models = []; const option = node('option', 'Model availability unknown'); option.value = ''; modelSelect.replaceChildren(option);
      byId('library-model-status').textContent = `${error.message} Check local setup and refresh. Evaluation is disabled; no model is downloaded.`;
    } finally { state.refreshing = false; syncControls(); }
  }
  byId('library-refresh-models').addEventListener('click', refreshModels);

  byId('library-run').addEventListener('click', async () => {
    if (byId('library-run').disabled) return;
    const ids = [...state.selected]; const model = modelSelect.value;
    state.busy = true; state.attempt += 1; syncControls();
    const batch = node('section', undefined, 'library-batch');
    const batchStatus = node('p');
    batch.append(node('h4', `Run attempt ${state.attempt} · ${model}`), node('p', `Requested cases: ${ids.join(', ')}`), batchStatus);
    byId('library-results').append(batch);
    try {
      const outcome = await runLibraryCases(ids, model, evaluate,
        (caseId, index, total) => { batchStatus.textContent = `Running ${index} of ${total}: ${caseId}.`; status(`${batchStatus.textContent} Waiting for local inference; no automatic retries.`); },
        result => { state.results.push(result); batch.append(renderResult(result)); });
      const message = outcome.error ? `Stopped at ${outcome.failedCaseId}: ${outcome.error.message} ${outcome.results.length} completed result(s) retained. ${outcome.unattempted.length} remaining case(s) not attempted. No result or pass is claimed for the failed request.` : `${outcome.results.length} evaluation(s) completed and persisted. Review actual outputs and checks; this is not automatic sign-off.`;
      batchStatus.textContent = message; batchStatus.classList.toggle('error', Boolean(outcome.error)); status(message, Boolean(outcome.error));
    } catch (error) {
      batchStatus.textContent = `Stopped: ${error.message} Previously completed results remain below. No further requests were sent.`;
      batchStatus.className = 'error'; status(batchStatus.textContent, true);
    } finally { state.busy = false; syncControls(); }
  });
  byId('library-export').addEventListener('click', () => {
    if (state.busy || !state.results.length) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({results: state.results}, null, 2)], {type: 'application/json'}));
    const link = node('a'); link.href = url; link.download = 'synthetic-library-results.json'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  renderCases(); refreshModels();
}

async function evaluate(payload) {
  let response;
  try {
    response = await fetch('/api/library/evaluate', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
  } catch { throw new Error('Connection lost. Persistence is unknown; no automatic retry was made.'); }
  let result;
  try { result = await response.json(); } catch { throw new Error(`HTTP ${response.status}: unreadable response. No verified result available.`); }
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${typeof result.detail === 'string' ? result.detail : 'Evaluation could not be completed.'}`);
  if (response.status !== 201 || result.case_id !== payload.case_id || result.id == null || !Array.isArray(result.checks) || !['pass', 'fail', 'needs_human_review'].includes(result.verdict) || result.output == null) {
    throw new Error('Unexpected evaluation response. No verified result available.');
  }
  return result;
}

function renderResult(result) {
  const article = node('article', undefined, 'library-result'); article.dataset.resultCaseId = result.case_id;
  article.append(node('h5', `${result.case_id} · ${verdictLabel(result.verdict)}`));
  article.append(node('p', `Record #${result.id} · application ${result.application_id} · dataset ${result.dataset_version} · model ${result.model} · prompt ${result.prompt_version} · latency ${result.latency_ms} ms`, 'library-metadata'));
  const pair = node('div', undefined, 'library-pair'); pair.append(block('Expected reference', result.expected), block('Actual model output', result.output)); article.append(pair);
  article.append(disclosure('Evaluated input', node('pre', printable(result.input))), node('p', `Why this outcome? ${result.oracle_explanation}`));
  const checks = node('ul', undefined, 'library-checks');
  for (const check of result.checks) {
    const li = node('li'); li.append(node('h6', `${check.field} · ${verdictLabel(check.status)}`), node('p', `Method: ${check.method}`));
    const values = node('div', undefined, 'library-pair'); values.append(block('Expected', check.expected), block('Actual', check.actual)); li.append(values); checks.append(li);
  }
  article.append(node('h5', 'Checks and methods'), checks, node('p', result.note), node('p', 'Human review required: inspect meaning, safety, and grounding. Natural-language checks are review aids, not semantic approval.', 'library-review-note'));
  return article;
}