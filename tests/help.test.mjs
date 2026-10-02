import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { matchesFaq, copyCommand, initializeHelp } from '../app/static/help.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('app/static/help.html');
const css = read('app/static/help.css');
const script = read('app/static/help.mjs');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const commands = [...html.matchAll(/<pre\b[^>]*id="([^"]+)"[^>]*><code>([\s\S]*?)<\/code><\/pre>/g)];
const repo = 'https://github.com/KrishnaDistributedcomputing/local-ai-testing-lab';

test('help route is explicit, preserves query strings and inherits strict app CSP', () => {
  const nginx = read('nginx/default.conf');
  assert.match(nginx, /location = \/help \{[\s\S]*?proxy_pass http:\/\/app:8000\/static\/help\.html;/);
  assert.match(nginx, /location = \/help\/ \{ return 302 \/help\$is_args\$args; \}/);
  const route = nginx.match(/location = \/help \{([\s\S]*?)\n    \}/)[1];
  assert.doesNotMatch(route, /proxy_hide_header|guide-headers|unsafe-inline/);
  assert.match(route, /X-Frame-Options DENY/);
  assert.match(read('app/main.py'), /script-src 'self'; style-src 'self'/);
});

test('all five portal templates link to Help & setup without replacing existing navigation', () => {
  for (const file of ['app/static/index.html', 'app/static/models.html', 'app/static/technique.html', 'AI_Testing_Field_Guide.html', 'AI_Testing_Preview.html']) {
    const page = read(file);
    const nav = page.match(/<nav\b[^>]*aria-label="Portal navigation"[^>]*>([\s\S]*?)<\/nav>/)[1];
    assert.match(nav, /<a href="\/help">Help &amp; setup<\/a>/, file);
    for (const link of ['/', '/#ai-evidence', '/models']) assert.ok(nav.includes(`href="${link}"`), file);
  }
  assert.match(read('app/static/index.html'), /New here\?[\s\S]*?href="\/help"/);
  assert.match(html, /href="\/help" aria-current="page">Help &amp; setup/);
});

test('guide inline script hashes remain exactly unchanged', () => {
  for (const [file, expected] of [
    ['AI_Testing_Field_Guide.html', 'DDcx4CIthTrXguX3bjbalgKf03m4aKek7/E3/C3IpOA='],
    ['AI_Testing_Preview.html', 'NJtxYASHUmk0x+mR5SZkoEe0aIh9VqdkD34TabVKwAs='],
  ]) {
    const source = read(file).replace(/\r\n?/g, '\n').match(/<script>([\s\S]*?)<\/script>/)[1];
    assert.equal(createHash('sha256').update(source).digest('base64'), expected, file);
  }
});

test('help has a skip target, task paths, table of contents, and valid unique anchors', () => {
  assert.equal(ids.length, new Set(ids).size);
  assert.match(html, /class="portal-skip" href="#main"/);
  assert.match(html, /<main id="main" tabindex="-1">/);
  assert.match(html, /aria-label="On this page"/);
  for (const task of ['First install', 'Explore without AI', 'Run first evaluation', 'Fix a problem']) assert.ok(html.includes(task));
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(anchor), anchor);
  const home = read('app/static/index.html');
  for (const [, anchor] of html.matchAll(/href="\/#([^"]+)"/g)) assert.ok(home.includes(`id="${anchor}"`), anchor);
});

test('strict static page uses only external scripts and styles with no execution or network behavior', () => {
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(policy.includes(directive));
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/);
  assert.doesNotMatch(html, /<style\b|\sstyle=|\son\w+=|javascript:/i);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  assert.match(scripts[0][1], /type="module" src="\/static\/help\.mjs"/);
  assert.equal(scripts[0][2], '');
  for (const [, asset] of html.matchAll(/(?:src|href)="\/static\/([^"#]+\.(?:css|mjs))"/g)) assert.ok(read(`app/static/${asset}`).length);
  assert.doesNotMatch(script, /\b(?:fetch|eval|Function|XMLHttpRequest|WebSocket|exec|spawn)\s*\(|innerHTML|insertAdjacentHTML|localStorage|sessionStorage/);
  assert.match(html, /It never starts services, downloads models, or runs a command/);
});

test('installation matches the documented sequence and never copies destructive or public commands', () => {
  const all = commands.map(([, , text]) => text).join('\n');
  const expected = [
    `git clone ${repo}.git`, 'cd local-ai-testing-lab', 'docker compose config --quiet',
    'docker compose build app', 'docker compose stop app ollama',
    'docker compose --profile setup run --rm model-pull', 'docker compose up -d', 'docker compose ps',
  ];
  let previous = -1;
  for (const command of expected) {
    const position = all.indexOf(command);
    assert.ok(position > previous, `missing or out-of-order: ${command}`);
    previous = position;
    assert.ok(read('docs/DEPLOYMENT.md').includes(command), command);
  }
  assert.ok(all.includes('docker compose down'));
  assert.doesNotMatch(all, /down\s+-v|0\.0\.0\.0|--insecure|--trusted-host|curl|Invoke-Expression|\bsudo\b/);
  assert.match(all, /if \(!\(Test-Path \.env\)\)/);
  assert.match(all, /if \[ ! -e \.env \]/);
  for (const resource of ['4 CPUs', '8 GB', '10 GB', 'not certified minimums', 'qwen2.5:1.5b', 'WSL2', 'Linux containers']) assert.ok(html.includes(resource), resource);
});

test('all copy controls point to visible, selectable command text and have unique accessible labels', () => {
  const buttons = [...html.matchAll(/<button type="button" data-copy="([^"]+)" hidden>([^<]+)<\/button>/g)];
  assert.equal(buttons.length, commands.length);
  assert.equal(new Set(buttons.map(([, , label]) => label)).size, buttons.length);
  for (const [, target] of buttons) {
    assert.ok(commands.some(([, id]) => id === target), target);
    assert.match(html, new RegExp(`<pre id="${target}" tabindex="0" aria-label="[^"]+"`));
  }
  assert.match(html, /id="copy-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.doesNotMatch(css, /\.help-copy-status[^}]*display:\s*none/);
  assert.match(script, /Command text selected/);
  assert.match(script, /Select the command text manually/);
});

test('FAQ remains readable without JavaScript and supports labeled progressive search', () => {
  const answers = [...html.matchAll(/<details id="(faq-[^"]+)" data-tasks="([^"]+)"><summary>([^<]+)<\/summary>([\s\S]*?)<\/details>/g)];
  assert.ok(answers.length >= 10);
  for (const [, , tasks, , body] of answers) {
    assert.doesNotMatch(body, /\bhidden\b/);
    assert.ok(body.includes('<p>'));
    for (const task of tasks.split(' ')) assert.ok(['install', 'explore', 'evaluate', 'fix'].includes(task));
  }
  assert.match(html, /id="faq-controls"[^>]*hidden/);
  assert.match(html, /<label for="faq-search">/);
  assert.match(html, /<label for="faq-task">/);
  assert.match(html, /id="faq-status"[^>]*role="status"[^>]*aria-live="polite"/);
  for (const term of ['429', '502', '503', '504', 'Model missing', 'port 8091', 'download', 'Embedded-browser', 'Oracle', 'Schema', 'Groundedness', 'Needs human review']) assert.ok(html.includes(term), term);
});

test('official prerequisites, source docs and local health destinations are linked', () => {
  for (const link of [
    'https://git-scm.com/downloads', 'https://docs.docker.com/desktop/features/wsl/',
    'https://docs.docker.com/engine/install/', 'https://docs.docker.com/compose/install/linux/',
    `${repo}/blob/main/docs/DEPLOYMENT.md`, `${repo}/blob/main/docs/USER_GUIDE.md`,
    'http://localhost:8091', 'http://localhost:8091/health', 'http://localhost:8091/ready',
  ]) assert.ok(html.includes(`href="${link}"`), link);
  assert.match(html, /GitHub Pages cannot run FastAPI, SQLite, or Ollama/);
  assert.match(html, /No authentication/);
  assert.match(html, /Every result requires human review/);
});

test('seven screenshots exist and are accessible, responsive and honestly labeled', () => {
  const images = [...html.matchAll(/<figure class="help-shot"><a href="([^"]+)"><img src="([^"]+)" alt="([^"]+)" loading="lazy"><\/a><figcaption>([\s\S]*?)<\/figcaption><\/figure>/g)];
  const names = ['01-home', '02-readiness', '03-library', '04-oracle', '05-evaluation', '06-models', '07-technique'];
  assert.equal(images.length, names.length);
  for (const name of names) assert.ok(images.some(([, , src]) => src === `/static/screenshots/${name}.png`), name);
  for (const [, href, src, alt, caption] of images) {
    assert.equal(href, src);
    const png = readFileSync(new URL(`../app${src}`, import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', src);
    assert.ok(png.length > 10000, `Screenshot must contain captured content: ${src}`);
    assert.ok(png.readUInt32BE(16) >= 1000, `Screenshot must be readable: ${src}`);
    assert.ok(read('docs/USER_GUIDE.md').includes(`../app${src}`), src);
    assert.ok(alt.length > 35);
    assert.match(caption, /Illustrative screenshot · captured 2026-10-02 · not (?:a )?live/);
    assert.match(caption, /full size/);
  }
  assert.match(css, /\.help-shot img \{[^}]*width: 100%;[^}]*height: auto;/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(max-width: 600px\)/);
});

test('FAQ matching combines literal words and task, with safe empty and hostile input', () => {
  const entry = { text: 'Model missing: readiness returns 503. Refresh inventory.', tasks: ['install', 'fix'] };
  assert.equal(matchesFaq(entry), true);
  assert.equal(matchesFaq(entry, '  MODEL   503  ', 'fix'), true);
  assert.equal(matchesFaq(entry, 'model inventory', 'install'), true);
  assert.equal(matchesFaq(entry, 'model', 'evaluate'), false);
  assert.equal(matchesFaq(entry, 'model download'), false);
  for (const query of ['[', '.*', '<script>', '\\', '(a+)+$']) assert.equal(matchesFaq(entry, query), false);
  assert.equal(matchesFaq({ text: 'Literal [ text', tasks: [] }, '['), true);
});

test('clipboard success copies the exact displayed command without selecting or executing it', async () => {
  let copied;
  const text = 'docker compose stop app ollama\ndocker compose --profile setup run --rm model-pull';
  assert.equal(await copyCommand(text, async value => { copied = value; }, () => assert.fail('selection should not run')), 'copied');
  assert.equal(copied, text);
});

test('denied, missing, and throwing clipboards select text; selection failure offers manual copying', async () => {
  for (const writer of [undefined, async () => { throw new Error('Denied'); }, () => { throw new Error('Unavailable'); }]) {
    let selected = 0;
    assert.equal(await copyCommand('safe text', writer, () => { selected += 1; return true; }), 'selected');
    assert.equal(selected, 1);
  }
  assert.equal(await copyCommand('text', undefined, () => false), 'manual');
  assert.equal(await copyCommand('text', undefined, () => { throw new Error('No selection'); }), 'manual');
});

// Minimal DOM adapter exercises state transitions without a DOM package or a browser dependency.
function faqFixture() {
  const element = properties => ({ hidden: false, open: false, value: '', listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    focus() { this.focused = true; }, scrollIntoView() { this.scrolled = true; }, ...properties });
  const items = [element({ id: 'faq-model', textContent: 'Missing model 503', dataset: { tasks: 'install fix' } }),
    element({ id: 'faq-429', textContent: 'Busy inference 429', dataset: { tasks: 'evaluate fix' }, open: true })];
  const elements = Object.fromEntries(['copy-status', 'faq-search', 'faq-task', 'faq-status', 'faq-empty', 'faq-reset', 'faq-controls'].map(id => [id, element({})]));
  const doc = element({ getElementById: id => elements[id], querySelectorAll: selector => selector === '#faq-list details' ? items : [] });
  const browser = element({ location: { hash: '' } });
  initializeHelp(doc, browser);
  return { items, elements, doc, browser };
}

test('filter updates counts, expands matches, exposes empty state, and restores manual disclosure state', () => {
  const { items, elements: e } = faqFixture();
  assert.equal(e['faq-controls'].hidden, false);
  e['faq-search'].value = 'model';
  e['faq-search'].listeners.input();
  assert.deepEqual(items.map(item => [item.hidden, item.open]), [[false, true], [true, false]]);
  assert.match(e['faq-status'].textContent, /^1 of 2/);
  e['faq-task'].value = 'evaluate';
  e['faq-task'].listeners.change();
  assert.equal(e['faq-empty'].hidden, false);
  e['faq-reset'].listeners.click();
  assert.deepEqual(items.map(item => [item.hidden, item.open]), [[false, false], [false, true]]);
  assert.equal(e['faq-search'].focused, true);
  assert.equal(e['faq-empty'].hidden, true);
});

test('FAQ deep links clear conflicting filters and reveal answers, including same-fragment clicks', () => {
  const { items, elements: e, browser, doc } = faqFixture();
  e['faq-search'].value = 'no matches';
  e['faq-search'].listeners.input();
  browser.location.hash = '#faq-model';
  browser.listeners.hashchange();
  assert.equal(e['faq-search'].value, '');
  assert.equal(items[0].hidden, false);
  assert.equal(items[0].open, true);
  assert.equal(items[0].scrolled, true);
  e['faq-search'].value = '429';
  e['faq-search'].listeners.input();
  doc.listeners.click({ target: { closest: () => ({ hash: '#faq-model' }) } });
  assert.equal(items[0].hidden, false);
  assert.equal(items[0].open, true);
});