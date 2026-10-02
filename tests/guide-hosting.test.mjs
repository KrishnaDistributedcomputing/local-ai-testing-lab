import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const nginx = read('nginx/default.conf');
const docker = read('Dockerfile');
const landing = read('app/static/index.html');

for (const [file, route] of [['AI_Testing_Field_Guide.html', '/guides/field-guide'], ['AI_Testing_Preview.html', '/guides/preview']]) {
  test(`${file}: Docker copy, public route, landing link and exact inline-script CSP`, () => {
    const html = read(file).replace(/\r\n?/g, '\n');
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.equal(scripts.length, 1);
    for (const [, source] of scripts) {
      const hash = createHash('sha256').update(source).digest('base64');
      assert.ok(nginx.includes(`'sha256-${hash}'`), 'Inline script changed: update its CSP hash before deploying.');
      assert.doesNotThrow(() => new Script(source));
    }
    assert.ok(docker.includes(file));
    assert.ok(nginx.includes(`location = ${route} {`));
    assert.ok(nginx.includes(`proxy_pass http://app:8000/static/guides/${file};`));
    assert.ok(landing.includes(`href="${route}"`));
    assert.ok(!/<script[^>]+src=|<link[^>]+rel=["']stylesheet/i.test(html), 'Guides must remain self-contained.');
    assert.ok(!/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/.test(scripts[0][1]), 'Guide scripts must not make API calls.');
  });
}

test('guide security policy is scoped and app CSP is not globally relaxed', () => {
  assert.match(nginx, /absolute_redirect off;/, 'Redirects must retain the public port, not container port 8080.');
  const headers = read('nginx/guide-headers.conf');
  assert.match(headers, /proxy_hide_header Content-Security-Policy/);
  assert.ok(read('compose.yaml').includes('./nginx/guide-headers.conf:/etc/nginx/guide-headers.conf:ro'));
  assert.equal((nginx.match(/connect-src 'none'/g) || []).length, 2);
  assert.equal((nginx.match(/frame-ancestors 'none'/g) || []).length, 2);
  assert.ok(!/script-src 'unsafe-inline'/.test(nginx));
  const appLocation = nginx.slice(nginx.indexOf('    location / {'));
  assert.ok(!appLocation.includes('proxy_hide_header'));
  assert.ok(!appLocation.includes('guide-headers'));
});