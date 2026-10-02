import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {models, filterModels, modelAvailability} from '../app/static/model-catalog.mjs';
import {techniques} from '../app/static/technique-catalog.mjs';
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('nine distinct documented models are allowlisted in Docker and example config', () => {
  assert.equal(models.length, 9);
  assert.equal(new Set(models.map(m => m.tag)).size, 9);
  for (const model of models) {
    for (const field of ['strengths','exercise','caution','runtime','license','source','size']) assert.ok(model[field]);
    assert.ok(model.source.startsWith('https://ollama.com/library/'));
    assert.ok(read('compose.yaml').includes(model.tag));
    assert.ok(read('.env.example').includes(model.tag));
    assert.ok(model.techniques.every(id => techniques.some(t => t.id === id)));
  }
});
test('every technique has at least one candidate and filtering combines query with technique', () => {
  for (const {id} of techniques) assert.ok(filterModels(id).length > 0);
  assert.ok(filterModels('playwright', 'coder').some(m => m.tag === 'qwen2.5-coder:7b'));
  assert.equal(filterModels('', 'no-such-model').length, 0);
  assert.equal(filterModels('', ' QWEN ').length, 5);
});
test('availability distinguishes configuration, missing inventory, missing weights and present weights', () => {
  assert.match(modelAvailability('phi4-mini'), /unknown/);
  assert.match(modelAvailability('phi4-mini', {allowed_models: []}), /Not enabled/);
  assert.match(modelAvailability('phi4-mini', {allowed_models: ['phi4-mini']}), /inventory unavailable/);
  const config = {allowed_models: ['phi4-mini'], inventory: {models: []}};
  assert.match(modelAvailability('phi4-mini', config), /not installed/);
  config.inventory.models.push({name: 'phi4-mini:latest'});
  assert.match(modelAvailability('phi4-mini', config), /inference unverified/);
});
test('matrix connects back to web directory and technique pages connect to matrix', () => {
  assert.ok(read('app/static/models.html').includes('href="/#ai-evidence"'));
  assert.ok(read('app/static/technique.html').includes('href="/models"'));
  assert.ok(read('app/static/index.html').includes('href="/models"'));
  assert.ok(read('nginx/default.conf').includes('location = /models {'));
  assert.ok(!read('app/static/models.html').includes('vscode-file:'));
});