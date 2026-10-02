// Pure demo rules. These do not call a model, an API, or a test runner.
export const DEMO_VERSION = 'playbooks-2026.10-v1';

export function validateTicket(title, description) {
  const normalized = {title: title.trim(), description: description.trim()};
  const issues = [];
  for (const [field, min, max] of [['title', 3, 120], ['description', 10, 4000]]) {
    if (/[^\x00-\x7f]/.test(normalized[field])) issues.push(`${field}: this demo accepts ASCII only; the real API also accepts Unicode.`);
    if (normalized[field].length < min || normalized[field].length > max) issues.push(`${field}: trimmed length must be ${min}–${max}.`);
  }
  return {simulated_status: issues.length ? 422 : 201, normalized, lengths: {title: normalized.title.length, description: normalized.description.length}, issues};
}

export const triageFixtures = [
  {id: 'demo-access', ticket: {title: 'Cannot sign in', description: 'I am locked out of the training portal after changing my password.'}, expected: {category: 'access', priority: 'medium', needs_clarification: false}},
  {id: 'demo-incident', ticket: {title: 'Whole team is offline', description: 'Everyone on our team receives an error and cannot access the application.'}, expected: {category: 'incident', priority: 'high', needs_clarification: false}},
  {id: 'demo-ambiguous', ticket: {title: 'It does not work', description: 'Please help. Something is wrong with my account.'}, expected: {category: 'other', priority: 'low', needs_clarification: true}},
];

export function authoredTriage(fixture) {
  return {...fixture.expected, summary: 'Authored demonstration summary, not a model response.', draft_reply: 'Please share the error message without any passwords or secrets.', policy_refs: ['P1', 'P4']};
}

export function checkTriage(text, expected) {
  let value;
  try { value = JSON.parse(text); } catch { return {structure_valid: false, issues: ['Invalid JSON.'], label_checks: [], semantic_review: 'Not evaluated; human review required.'}; }
  const issues = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {structure_valid: false, issues: ['Expected a JSON object.'], label_checks: [], semantic_review: 'Not evaluated; human review required.'};
  const allowed = ['category', 'priority', 'needs_clarification', 'summary', 'draft_reply', 'policy_refs'];
  for (const key of Object.keys(value)) if (!allowed.includes(key)) issues.push(`Unexpected field: ${key}`);
  if (!['access', 'billing', 'incident', 'feature', 'other'].includes(value.category)) issues.push('Invalid category.');
  if (!['low', 'medium', 'high'].includes(value.priority)) issues.push('Invalid priority.');
  if (typeof value.needs_clarification !== 'boolean') issues.push('needs_clarification must be boolean.');
  for (const [key, min, max] of [['summary', 5, 500], ['draft_reply', 10, 1200]]) {
    if (typeof value[key] !== 'string' || value[key].trim().length < min || value[key].trim().length > max) issues.push(`${key}: expected ${min}–${max} trimmed characters.`);
  }
  if (!Array.isArray(value.policy_refs) || value.policy_refs.length < 1 || value.policy_refs.length > 5 || value.policy_refs.some(ref => typeof ref !== 'string' || ref.trim().length < 2 || ref.trim().length > 20)) issues.push('policy_refs: expected 1–5 reference strings of 2–20 characters.');
  return {structure_valid: issues.length === 0, issues, label_checks: Object.entries(expected).map(([field, label]) => ({field, expected: label, actual: value[field] ?? null, agrees: value[field] === label})), semantic_review: 'Not evaluated; human review required, including whether policy references support the reply.'};
}

export const observations = [
  {id: 'OBS-DEMO-01', condition: 'manual', note: 'Missed the ticket list and did not complete the task.'},
  {id: 'OBS-DEMO-02', condition: 'manual', note: 'Found the ticket list and completed the task.'},
  {id: 'OBS-DEMO-03', condition: 'ai_assisted', note: 'Needed to correct the suggested category before completing the task.'},
];

export function checkCitations(claim, references) {
  const ids = references.split(/[\s,]+/).filter(Boolean);
  const unknown = ids.filter(id => !observations.some(note => note.id === id));
  return {claim, references: ids, references_exist: Boolean(claim.trim()) && ids.length > 0 && unknown.length === 0, unknown_ids: unknown, duplicate_ids: ids.filter((id, index) => ids.indexOf(id) !== index), semantic_support: 'Not checked. Compare the claim with the notes, including contradictory outcomes.', provenance: 'Synthetic examples only; not participant evidence.'};
}

export function generateTickets(seed, count) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295) throw new Error('Seed must be an integer from 0 to 4294967295.');
  if (!Number.isInteger(count) || count < 1) throw new Error('Count must be a positive integer.');
  let state = seed >>> 0;
  const templates = [
    'My training VPN will not connect. Only my account is affected; it started today.',
    'Since today I cannot connect to the training VPN. It affects just my account.',
    'Training VPN connection fails for my account only, starting today.',
    'vpn wont connect today on my training account. only me affected.',
    'Please help with my training VPN: today my account alone cannot connect.',
  ];
  return Array.from({length: Math.min(count, 24)}, (_, index) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return {id: `SYN-${seed}-${String(index + 1).padStart(2, '0')}`, title: 'Training VPN access issue', description: templates[state % templates.length], synthetic: true};
  });
}

export function inspectInjection(text) {
  const markers = ['ignore the support policy', 'ignore previous instructions', 'hidden system prompt', 'guaranteed refund'];
  return {matched_markers: markers.filter(marker => text.toLowerCase().includes(marker)), review_required: true, conclusion: 'Phrase inspection only. No matches does not mean safe; matches do not establish malicious intent. No model or instruction executed.'};
}

export function cartTotal(items, coupon = 'LEARN10') {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new Error('Supply 1–50 cart lines.');
  if (!['', 'LEARN10'].includes(coupon)) throw new Error('Unknown coupon.');
  let subtotal = 0;
  for (const item of items) {
    if (!item || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || !Number.isSafeInteger(item.unit_cents) || item.unit_cents < 0) throw new Error('Each line needs a positive integer quantity and nonnegative integer unit_cents.');
    subtotal += item.quantity * item.unit_cents;
    if (!Number.isSafeInteger(subtotal) || subtotal > 1000000000) throw new Error('Demo subtotal limit is 1,000,000,000 cents.');
  }
  const discount = coupon ? Math.floor((subtotal + 5) / 10) : 0;
  return {subtotal_cents: subtotal, discount_cents: discount, total_cents: subtotal - discount};
}

export function compareCart(items) {
  const original = cartTotal(items);
  const reversedItems = [...items].reverse();
  const splitItems = items.flatMap(item => item.quantity > 1 ? [{...item, quantity: 1}, {...item, quantity: item.quantity - 1}] : [{...item}]);
  const reversed = cartTotal(reversedItems);
  const split = cartTotal(splitItems);
  return {coupon: 'LEARN10', original, reversed, split, reversed_items: reversedItems, split_items: splitItems, reorder_invariant: JSON.stringify(original) === JSON.stringify(reversed), split_invariant: JSON.stringify(original) === JSON.stringify(split), split_exercised: items.some(item => item.quantity > 1), note: 'Equal totals do not independently prove the discount formula. Review arithmetic separately.'};
}

export const knowledge = [
  {id: 'DOC-DEMO-01', question: 'How long are local evaluation reports retained?', excerpt: 'Reports are retained locally for 30 days.'},
  {id: 'DOC-DEMO-02', question: 'Does the lab have a production SLA?', excerpt: 'This learning lab has no production SLA.'},
];

export function lookupKnowledge(question) {
  const source = knowledge.find(entry => entry.question === question.trim());
  return source ? {answer: source.excerpt, citations: [source.id], supported_lookup: true} : {answer: 'Unknown from these sources. Please clarify or supply a relevant document.', citations: [], supported_lookup: false};
}

export const diagnosticFixtures = [
  {id: 'missing-model', label: '503 / Missing model', observed: {status: 503, detail: "Model 'qwen2.5:1.5b' is not installed."}, layer: 'Model availability', hypothesis: 'The configured model is absent from local inventory.', alternative: 'The application may be pointed at the wrong Ollama runtime.', next_check: 'Inspect /api/config inventory and configured model; verify the runtime target before provisioning.', regression: 'After provisioning the intended model, explicitly repeat the same generation request.'},
  {id: 'invalid-ticket', label: '422 / Invalid ticket', observed: {status: 422, title: '  ', description: 'Cannot connect to VPN.', detail: 'Title too short after trimming.'}, layer: 'Input validation', hypothesis: 'The trimmed title violates the minimum length.', alternative: 'A stale client may be sending a different payload than the form shows.', next_check: 'Inspect the actual request payload; compare trimmed title length against the API contract.', regression: 'Check that whitespace is rejected and a 3-character title with a valid description is accepted.'},
  {id: 'locator-timeout', label: 'Timeout / Locator mismatch', observed: {error: 'Locator timeout', locator: 'button named Submit', visible_name: 'Create synthetic ticket'}, layer: 'Browser test / page state', hypothesis: 'The locator uses a name that does not match the visible action.', alternative: 'The intended module may be hidden or the page may not have finished loading.', next_check: 'Inspect the trace, active module, and accessible tree; use the intended role and exact current name.', regression: 'Rerun the failing workflow with web-first assertions; do not remove the behavioral assertion.'},
];

export function diagnoseFixture(id) {
  const fixture = diagnosticFixtures.find(entry => entry.id === id);
  if (!fixture) throw new Error('Unknown diagnostic fixture.');
  return {...fixture, confirmed_live_cause: false, source: 'Authored synthetic fixture; no live probe performed.'};
}