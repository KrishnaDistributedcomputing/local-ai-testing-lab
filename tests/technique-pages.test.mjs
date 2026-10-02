import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {techniques, techniqueUrl, techniqueForPath} from '../app/static/technique-catalog.mjs';
import {playbooks} from '../app/static/playbook-content.mjs';
import {explanations} from '../app/static/playbook-explanations.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const index = read('app/static/index.html');
const nginx = read('nginx/default.conf');
const route = new RegExp(nginx.match(/location ~ (\^\/techniques\/\S+) \{/)[1]);

test('all ten requested techniques and existing Agent Safety have unique landing pages', () => {
  assert.equal(techniques.length, 11);
  assert.equal(new Set(techniques.map(t => t.id)).size, 11);
  assert.equal(new Set(techniques.map(techniqueUrl)).size, 11);
  assert.deepEqual(techniques.map(t => t.id), playbooks.map(p => p.id));
});

for (const technique of techniques) {
  test(`${technique.slug}: linked heading, CTA, route, explanation and sample`, () => {
    const url = techniqueUrl(technique);
    assert.ok(index.includes(`<h3><a href="${url}">${technique.title}</a></h3>`));
    assert.ok(index.includes(`class="playbook-link" href="${url}"`));
    assert.equal(techniqueForPath(url), technique);
    assert.equal(techniqueForPath(`${url}/`), technique);
    assert.match(url, route);
    assert.match(`${url}/`, route);
    const book = playbooks.find(p => p.id === technique.id);
    assert.equal(book.steps.length, 4);
    assert.ok(book.evidence.length && book.limitation && explanations[book.id].aiRole);
  });
}

test('unknown and nested paths do not resolve to a technique', () => {
  for (const path of ['/techniques/unknown', '/techniques/coverage-design/extra', '/techniques/', '/coverage-design']) {
    assert.equal(techniqueForPath(path), undefined);
    assert.ok(!route.test(path));
  }
});

test('landing shell uses external assets, its own initializer and no app-wide startup', () => {
  const shell = read('app/static/technique.html');
  assert.ok(shell.includes('src="/static/technique.mjs"'));
  assert.ok(shell.includes('href="/static/technique.css"'));
  assert.ok(!shell.includes('/static/app.js'));
  const scripts = [...shell.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.ok(scripts.every(([, attributes, body]) => attributes.includes('src=') && !body.trim()));
  assert.match(read('app/static/playbooks.mjs'), /root\.dataset\.playbook/);
  assert.ok(nginx.includes('rewrite ^ /static/technique.html break;'));
});