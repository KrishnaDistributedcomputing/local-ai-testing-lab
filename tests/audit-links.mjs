// Read-only HTTP audit. Run against the deployed portal; --external checks source links too.
import {readFileSync} from 'node:fs';
import {techniques, techniqueUrl} from '../app/static/technique-catalog.mjs';
import {models} from '../app/static/model-catalog.mjs';
const base = process.env.PORTAL_URL || 'http://localhost:8091';
const pages = ['/', '/models', '/guides/field-guide', '/guides/preview', ...techniques.map(techniqueUrl)];
const targets = new Set(pages);
const external = new Set(models.flatMap(m => [m.source, m.extraSource].filter(Boolean)));
for (const file of ['app/static/index.html','app/static/models.html','app/static/technique.html','AI_Testing_Field_Guide.html','AI_Testing_Preview.html']) {
  const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (href.startsWith('https://')) external.add(href.replaceAll('&amp;', '&'));
    else if (href.startsWith('/')) targets.add(href.split('#')[0]);
  }
}
// Include aliases and trailing slashes, which are easily missed by a page-only audit.
for (const path of ['/techniques','/techniques/','/guides/field-guide/','/guides/preview/','/models/','/AI_Testing_Field_Guide.html','/AI_Testing_Preview.html']) targets.add(path);
async function check(url) {
  try {
    const response = await fetch(url, {signal: AbortSignal.timeout(15000), redirect: 'follow'});
    await response.body?.cancel();
    return {url, status: response.status, final: response.url, result: response.ok ? 'ok' : [401,403,429].includes(response.status) ? 'restricted' : 'failed'};
  } catch (error) { return {url, result: 'unverified', reason: error.message}; }
}
const urls = [...targets].map(path => new URL(path, base).href);
if (process.argv.includes('--external')) urls.push(...external);
const results = [];
for (let start = 0; start < urls.length; start += 6) results.push(...await Promise.all(urls.slice(start, start + 6).map(check)));
console.log(JSON.stringify({checked: results.length, results}, null, 2));
// Remote failures can be proxy/bot restrictions; only local failures fail this audit.
if (results.some(r => r.url.startsWith(base) && r.result !== 'ok')) process.exitCode = 1;