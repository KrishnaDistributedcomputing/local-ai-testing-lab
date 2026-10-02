import {filterModels, modelAvailability} from './model-catalog.mjs';
import {techniques, techniqueUrl} from './technique-catalog.mjs';
import {playbooks} from './playbook-content.mjs';

const byId = id => document.getElementById(id);
const node = (tag, text) => { const element = document.createElement(tag); if (text) element.textContent = text; return element; };
const anchor = (text, href) => { const link = node('a', text); link.href = href; return link; };
let config;
let inventoryMessage = 'Checking inventory…';
for (const technique of techniques) {
  const book = playbooks.find(book => book.id === technique.id);
  const option = node('option', `${book.number} / ${book.technique}`); option.value = technique.id;
  byId('matrix-technique').append(option);
}
const requested = new URLSearchParams(location.search).get('technique');
if (techniques.some(t => t.id === requested)) byId('matrix-technique').value = requested;

function render() {
  const rows = filterModels(byId('matrix-technique').value, byId('matrix-search').value);
  byId('matrix-rows').replaceChildren();
  for (const model of rows) {
    const row = node('tr'); row.setAttribute('role', 'row');
    const heading = node('th'); heading.scope = 'row'; heading.setAttribute('role', 'rowheader');
    heading.append(node('strong', model.name), node('code', model.tag), node('p', `${model.license} · ≈ ${model.size}`), anchor('Model card / artifact', model.source));
    if (model.extraSource) heading.append(node('br'), anchor('Publisher model card', model.extraSource));
    const exercise = node('td'); exercise.append(node('p', model.exercise));
    const links = node('ul');
    for (const id of model.techniques) {
      const technique = techniques.find(t => t.id === id);
      const book = playbooks.find(p => p.id === id);
      const item = node('li'); item.append(anchor(book.technique, techniqueUrl(technique))); links.append(item);
    }
    exercise.append(links);
    const constraints = node('td'); constraints.append(node('p', model.caution), node('p', model.runtime));
    const availability = node('td'); availability.append(node('p', modelAvailability(model.tag, config)), node('p', 'Local benchmark: not run'));
    if (config?.allowed_models?.includes(model.tag)) availability.append(anchor('Open review console →', `/techniques/model-quality?model=${encodeURIComponent(model.tag)}#hands-on`));
    const strengths = node('td', model.strengths);
    for (const [cell, title] of [[strengths, 'Published strengths'], [exercise, 'Testing exercise & technique links'], [constraints, 'Constraints & runtime'], [availability, 'Local availability']]) {
      cell.setAttribute('role', 'cell');
      const label = node('span', title); label.className = 'matrix-cell-label'; label.setAttribute('aria-hidden', 'true');
      cell.prepend(label);
    }
    row.append(heading, strengths, exercise, constraints, availability);
    byId('matrix-rows').append(row);
  }
  byId('matrix-status').textContent = `${rows.length} model options shown. ${inventoryMessage}${rows.length ? '' : ' Clear the search or select another technique.'}`;
}
async function refresh() {
  byId('matrix-refresh').disabled = true;
  try {
    const response = await fetch('/api/config', {signal: AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('Config unavailable');
    config = await response.json();
    inventoryMessage = `Inventory checked at ${new Date().toLocaleTimeString()}. Weight presence does not verify inference compatibility.`;
  } catch {
    config = undefined;
    inventoryMessage = 'Inventory unavailable; published guidance remains readable.';
  } finally { byId('matrix-refresh').disabled = false; render(); }
}
byId('matrix-technique').addEventListener('change', () => {
  const url = new URL(location.href);
  if (byId('matrix-technique').value) url.searchParams.set('technique', byId('matrix-technique').value); else url.searchParams.delete('technique');
  history.replaceState(null, '', url); render();
});
byId('matrix-search').addEventListener('input', render);
byId('matrix-refresh').addEventListener('click', refresh);
render();
refresh();