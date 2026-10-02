import {techniques, techniqueUrl, techniqueForPath} from './technique-catalog.mjs';
import {playbooks} from './playbook-content.mjs';
import {explanations} from './playbook-explanations.mjs';

const byId = id => document.getElementById(id);
const text = (id, value) => { byId(id).textContent = value; };
const link = (title, href) => {
  const anchor = document.createElement('a');
  anchor.textContent = title;
  anchor.href = href;
  return anchor;
};
const selected = techniqueForPath(window.location.pathname);

for (const technique of techniques) {
  const playbook = playbooks.find(item => item.id === technique.id);
  const anchor = link(`${playbook.number} / ${playbook.technique}`, techniqueUrl(technique));
  if (technique === selected) anchor.setAttribute('aria-current', 'page');
  byId('technique-directory').append(anchor);
}

if (!selected) {
  document.title = 'Technique not found | Local AI Testing Lab';
  text('technique-title', 'Choose a testing technique');
  text('technique-load-status', 'This technique was not found. Choose a page from the directory below.');
  document.querySelector('.technique-actions').hidden = true;
} else {
  const playbook = playbooks.find(item => item.id === selected.id);
  const explanation = explanations[selected.id];
  byId('technique-model-matrix').href = `/models?technique=${encodeURIComponent(selected.id)}`;
  document.title = `${playbook.technique} — ${selected.title} | Local AI Testing Lab`;
  document.querySelector('meta[name="description"]').content = playbook.description;
  text('technique-kicker', `${playbook.number} / ${playbook.technique}`);
  text('technique-title', selected.title);
  text('technique-description', playbook.description);
  text('technique-mode', playbook.mode);
  text('technique-purpose', explanation.purpose);
  text('technique-ai-role', explanation.aiRole);
  text('technique-sample', playbook.title);
  text('technique-contract', playbook.contract);
  text('technique-limit', playbook.limitation);
  byId('learning-goals').hidden = false;
  byId('hands-on').hidden = false;
  // Reuse exactly the same renderer, but instantiate only this page's sample.
  byId('technique-playbook-list').dataset.playbook = selected.id;
  const index = techniques.indexOf(selected);
  for (const [neighbor, prefix] of [[techniques[index - 1], '← Previous'], [techniques[index + 1], 'Next →']]) {
    if (neighbor) {
      const nextBook = playbooks.find(item => item.id === neighbor.id);
      byId('technique-pagination').append(link(`${prefix}: ${nextBook.technique}`, techniqueUrl(neighbor)));
    }
  }
  try {
    await import('./playbooks.mjs');
    text('technique-load-status', 'Sample ready. No checks have run yet.');
    // Modules arrive after the initial document: honor direct section URLs.
    const target = document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView({block: 'start'});
  } catch {
    text('technique-load-status', 'The interactive sample could not load. Reload the page or return to the main lab; no results have been produced.');
  }
}