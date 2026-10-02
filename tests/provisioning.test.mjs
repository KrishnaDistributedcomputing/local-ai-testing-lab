import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('model provisioning starts its own server, checks readiness and cleans up', () => {
  const compose = readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8');
  const setup = compose.split('  model-pull:')[1].split('\nvolumes:')[0];
  assert.match(setup, /profiles: \[setup\]/);
  assert.match(setup, /- provisioning/);
  assert.doesNotMatch(setup, /- runtime|ports:/);
  assert.match(setup, /ollama serve &/);
  assert.match(setup, /until ollama list/);
  assert.match(setup, /-ge 100/);
  assert.match(setup, /trap .* EXIT/);
  assert.match(setup, /ollama pull/);
});