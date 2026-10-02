import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('all page templates offer a technique directory, matrix and portal navigation', () => {
  for (const file of ['app/static/index.html', 'app/static/technique.html', 'app/static/models.html', 'AI_Testing_Field_Guide.html', 'AI_Testing_Preview.html']) {
    const html = read(file);
    assert.ok(html.includes('aria-label="Portal navigation"'), file);
    assert.ok(html.includes('href="/#ai-evidence"'), file);
    assert.ok(html.includes('href="/models"'), file);
    assert.ok(!html.includes('vscode-file:'), file);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size, `${file}: duplicate IDs`);
    for (const [, hash] of html.matchAll(/href="#([^"]+)"/g)) {
      assert.ok(ids.includes(hash), `${file}: missing local target ${hash}`);
    }
  }
});

test('directory and guide trailing slash paths redirect to existing destinations', () => {
  const nginx = read('nginx/default.conf');
  for (const path of ['/techniques', '/techniques/', '/guides/field-guide/', '/guides/preview/']) {
    assert.ok(nginx.includes(`location = ${path} { return 302 `));
  }
});

test('module bookmarks restore visible panels and old playbook hashes open parent disclosures', () => {
  const app = read('app/static/app.js');
  assert.ok(app.includes("window.addEventListener('hashchange', restoreModule)"));
  assert.ok(app.includes('window.location.hash = button.dataset.module'));
  assert.ok(read('app/static/playbooks.mjs').includes("ancestor.tagName === 'DETAILS'"));
});

test('responsive matrix supplies semantic roles and visible small-screen labels', () => {
  assert.ok(read('app/static/models.html').includes('role="table"'));
  assert.ok(read('app/static/models.mjs').includes("cell.setAttribute('role', 'cell')"));
  assert.ok(read('app/static/models.css').includes('.matrix-cell-label { display: block;'));
});