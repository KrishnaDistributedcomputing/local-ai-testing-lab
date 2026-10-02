import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {libraryCases, filterLibraryCases, selectLibraryCase, libraryModels, libraryPayload, runLibraryCases} from '../app/static/library-core.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const dataset = JSON.parse(read('app/data/golden.json'));

test('library derives all counts and combines application, tag and trimmed case-insensitive search', () => {
  const count = dataset.applications.reduce((sum, app) => sum + app.cases.length, 0);
  assert.equal(libraryCases(dataset).length, count);
  assert.equal(filterLibraryCases(dataset).length, count);
  const rows = filterLibraryCases(dataset, {applicationId: 'shopping-cart', tag: 'boundary', query: ' CART-ROUNDING '});
  assert.deepEqual(rows.map(row => row.testCase.id), ['cart-rounding']);
  assert.equal(filterLibraryCases(dataset, {applicationId: 'support-desk', tag: 'calculation'}).length, 0);
  assert.equal(filterLibraryCases(dataset, {query: 'no-such-case-12345'}).length, 0);
});

test('search covers IDs, nested inputs and oracle explanations', () => {
  assert.ok(filterLibraryCases(dataset, {query: 'support-access'}).some(row => row.testCase.id === 'support-access'));
  assert.ok(filterLibraryCases(dataset, {query: 'training portal'}).some(row => row.testCase.id === 'support-access'));
  assert.ok(filterLibraryCases(dataset, {query: 'taking precedence'}).some(row => row.testCase.id === 'support-incident'));
});

test('selection is immutable, capped at four, deduplicated and independent of filtering', () => {
  const original = new Set(['a', 'b', 'c']);
  const fourth = selectLibraryCase(original, 'd', true);
  assert.equal(original.size, 3);
  assert.equal(fourth.selected.size, 4);
  assert.equal(fourth.limited, false);
  assert.equal(selectLibraryCase(fourth.selected, 'd', true).limited, false);
  const fifth = selectLibraryCase(fourth.selected, 'e', true);
  assert.equal(fifth.limited, true);
  assert.deepEqual([...fifth.selected], ['a', 'b', 'c', 'd']);
  filterLibraryCases(dataset, {applicationId: 'knowledge-base'});
  assert.deepEqual([...fourth.selected], ['a', 'b', 'c', 'd']);
  const removed = selectLibraryCase(fourth.selected, 'b', false);
  assert.equal(selectLibraryCase(removed.selected, 'e', true).selected.size, 4);
});

test('model inventory supports name/model variants and symmetric latest aliases, never unallowlisted models', () => {
  const config = {allowed_models: ['phi4-mini', 'qwen:latest', 'qwen:1.5b', 'absent', 'registry:5000/team/model'], inventory: {models: [
    {name: 'phi4-mini:latest'}, {model: 'qwen'}, {name: 'not-allowed'}, {model: 'registry:5000/team/model:latest'},
  ]}};
  assert.deepEqual(libraryModels(config).filter(model => model.available).map(model => model.name), ['phi4-mini', 'qwen:latest', 'registry:5000/team/model']);
  assert.equal(libraryModels(config).find(model => model.name === 'absent').reason, 'not installed');
  assert.equal(libraryModels(config).some(model => model.name === 'not-allowed'), false);
});

test('missing, empty or errored inventory fails closed', () => {
  for (const inventory of [undefined, {}, {models: []}, {models: [{name: 'phi4-mini'}], error: 'unreachable'}]) {
    assert.equal(libraryModels({allowed_models: ['phi4-mini'], inventory})[0].available, false);
  }
  assert.deepEqual(libraryModels(undefined), []);
  assert.deepEqual(libraryModels({allowed_models: 'phi4-mini', inventory: {models: [{name: 'phi4-mini'}]}}), []);
});

test('evaluation payload only contains case ID and optional model, never oracle data', () => {
  assert.deepEqual(libraryPayload('support-access', 'phi4-mini'), {case_id: 'support-access', model: 'phi4-mini'});
  assert.deepEqual(libraryPayload('support-access'), {case_id: 'support-access'});
  assert.throws(() => libraryPayload(' '));
  assert.throws(() => libraryPayload({case_id: 'a', expected: 'do not send'}));
});

test('runs sequentially, announces each case and retains completed failures as genuine results', async () => {
  let active = 0;
  const progress = [];
  const shown = [];
  const outcome = await runLibraryCases(['a', 'b', 'c'], 'phi4-mini', async payload => {
    active += 1; assert.equal(active, 1);
    await Promise.resolve(); active -= 1;
    assert.deepEqual(Object.keys(payload), ['case_id', 'model']);
    return {case_id: payload.case_id, verdict: payload.case_id === 'a' ? 'fail' : 'needs_human_review'};
  }, (...args) => progress.push(args), result => shown.push(result));
  assert.equal(outcome.error, null);
  assert.equal(shown.length, 3);
  assert.deepEqual(progress, [['a', 1, 3], ['b', 2, 3], ['c', 3, 3]]);
});

test('first upstream error stops requests with partial evidence and no invented result', async () => {
  const called = [];
  const shown = [];
  const failure = new Error('HTTP 503: Model missing');
  const outcome = await runLibraryCases(['a', 'b', 'c'], 'phi4-mini', async ({case_id}) => {
    called.push(case_id);
    if (case_id === 'b') throw failure;
    return {id: 1, case_id, verdict: 'fail'};
  }, () => {}, result => shown.push(result));
  assert.deepEqual(called, ['a', 'b']);
  assert.equal(outcome.error, failure);
  assert.equal(outcome.failedCaseId, 'b');
  assert.deepEqual(outcome.unattempted, ['c']);
  assert.deepEqual(outcome.results, shown);
  assert.equal(shown.length, 1);
});

test('runner rejects empty, oversized or duplicate selections before sending anything', async () => {
  for (const ids of [[], ['a', 'b', 'c', 'd', 'e'], ['a', 'a']]) {
    await assert.rejects(runLibraryCases(ids, 'model', () => assert.fail('Must not call upstream')), /one to four/);
  }
});

test('library shell has labeled controls, live status, legacy form and cache-versioned module chain', () => {
  const html = read('app/static/index.html');
  for (const id of ['library-tag', 'library-search', 'library-model']) assert.ok(html.includes(`for="${id}"`));
  for (const id of ['library-count', 'library-status', 'library-model-status']) assert.match(html, new RegExp(`id="${id}"[^>]*role="status"[^>]*aria-live="polite"`));
  assert.ok(html.includes('id="evaluation-form"'));
  assert.match(html, /type="module" src="\/static\/app\.js\?v=20261001-library-1"/);
  assert.ok(read('app/static/app.js').includes("./library-ui.mjs?v=20261001-library-1"));
  const ui = read('app/static/library-ui.mjs');
  assert.ok(ui.includes("./library-core.mjs?v=20261001-library-1"));
  assert.doesNotMatch(ui, /innerHTML|outerHTML|insertAdjacentHTML/);
  assert.ok(ui.includes('hidden by current filters'));
  assert.ok(ui.includes("setAttribute('aria-pressed'"));
});

test('every rich exercise is discoverable by scenario, steps, failure modes and variation', () => {
  for (const {testCase} of libraryCases(dataset)) {
    for (const text of [testCase.scenario, ...testCase.test_steps, ...testCase.failure_modes, testCase.variation]) {
      assert.ok(text.length > 10);
      assert.ok(filterLibraryCases(dataset, {query: text}).some(row => row.testCase.id === testCase.id));
    }
  }
  const ui = read('app/static/library-ui.mjs');
  for (const field of ['scenario', 'test_steps', 'failure_modes', 'variation']) assert.ok(ui.includes(`testCase.${field}`));
});