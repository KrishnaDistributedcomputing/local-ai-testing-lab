/** Match literal search words and an optional task; never interpret user input as markup or a regex. */
export function matchesFaq({ text, tasks }, query = '', task = '') {
  const words = query.trim().toLocaleLowerCase('en').split(/\s+/).filter(Boolean);
  const haystack = text.toLocaleLowerCase('en');
  return (!task || tasks.includes(task)) && words.every(word => haystack.includes(word));
}

/** Copy only: a missing or denied clipboard falls back to selecting visible command text. */
export async function copyCommand(text, writeText, selectText) {
  try {
    if (typeof writeText !== 'function') throw new Error('Clipboard unavailable');
    await writeText(text);
    return 'copied';
  } catch {
    try {
      return selectText() === false ? 'manual' : 'selected';
    } catch {
      return 'manual';
    }
  }
}

export function initializeHelp(doc, browser) {
  const live = doc.getElementById('copy-status');
  for (const button of doc.querySelectorAll('button[data-copy]')) {
    const command = doc.getElementById(button.dataset.copy);
    if (!command) continue;
    button.hidden = false;
    const feedback = doc.createElement('p');
    feedback.className = 'help-copy-feedback';
    feedback.hidden = true;
    command.after(feedback);
    button.addEventListener('click', async () => {
      button.disabled = true;
      live.textContent = '';
      let result;
      try {
        // Access can itself be denied in restricted browser contexts.
        const clipboard = browser.navigator?.clipboard;
        result = await copyCommand(command.textContent, clipboard?.writeText?.bind(clipboard), () => selectCommand(command));
      } catch {
        result = await copyCommand(command.textContent, undefined, () => selectCommand(command));
      }
      const message = result === 'copied'
        ? 'Copied. Review the commands, then paste them into your terminal. Nothing was run.'
        : result === 'selected'
          ? 'Clipboard unavailable. Command text selected: press Ctrl+C (Windows/Linux) or Command+C (Mac), then paste into your terminal. Nothing was run.'
          : 'Clipboard unavailable. Select the command text manually and press Ctrl+C (Windows/Linux) or Command+C (Mac). Nothing was run.';
      feedback.hidden = false;
      feedback.textContent = message;
      live.textContent = `${button.textContent}: ${message}`;
      button.disabled = false;
    });
  }

  function selectCommand(command) {
    command.focus();
    const selection = browser.getSelection();
    if (!selection) return false;
    const range = doc.createRange();
    range.selectNodeContents(command);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }

  const search = doc.getElementById('faq-search');
  const task = doc.getElementById('faq-task');
  const items = [...doc.querySelectorAll('#faq-list details')];
  const entries = items.map(item => ({ text: item.textContent, tasks: item.dataset.tasks.split(/\s+/) }));
  const status = doc.getElementById('faq-status');
  const empty = doc.getElementById('faq-empty');
  const savedOpen = new Map();
  let wasFiltering = false;

  function filter() {
    const filtering = Boolean(search.value.trim() || task.value);
    if (filtering && !wasFiltering) items.forEach(item => savedOpen.set(item, item.open));
    let count = 0;
    items.forEach((item, index) => {
      const matches = matchesFaq(entries[index], search.value, task.value);
      item.hidden = !matches;
      if (filtering) item.open = matches;
      else if (wasFiltering) item.open = savedOpen.get(item) ?? false;
      if (matches) count += 1;
    });
    wasFiltering = filtering;
    status.textContent = `${count} of ${items.length} answers shown${filtering ? '. Matching answers are expanded.' : '. Select a question to expand it.'}`;
    empty.hidden = count !== 0;
  }

  function reset() {
    search.value = '';
    task.value = '';
    filter();
  }

  function revealLinkedAnswer() {
    const item = items.find(entry => `#${entry.id}` === browser.location.hash);
    if (!item) return;
    reset();
    item.open = true;
    item.scrollIntoView({ block: 'start' });
  }

  search.addEventListener('input', filter);
  task.addEventListener('change', filter);
  doc.getElementById('faq-reset').addEventListener('click', () => { reset(); search.focus(); });
  // Same-fragment links must also reveal answers hidden by a subsequent filter.
  doc.addEventListener('click', event => {
    const link = event.target.closest?.('a[href^="#faq-"]');
    if (link && link.hash === browser.location.hash) revealLinkedAnswer();
  });
  browser.addEventListener('hashchange', revealLinkedAnswer);
  doc.getElementById('faq-controls').hidden = false;
  filter();
  revealLinkedAnswer();
}

if (typeof document !== 'undefined') initializeHelp(document, window);