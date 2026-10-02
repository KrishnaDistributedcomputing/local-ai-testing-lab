// Stable, shareable landing-page URLs, mapped to the existing runnable playbooks.
export const techniques = [
  {id: 'coverage', slug: 'coverage-design', title: 'Broader candidate coverage'},
  {id: 'model', slug: 'model-quality', title: 'Inspectable model behavior'},
  {id: 'research', slug: 'research-quality', title: 'Research synthesis with citations'},
  {id: 'accessibility', slug: 'inclusive-interaction', title: 'Accessibility support, not proof'},
  {id: 'synthetic', slug: 'synthetic-data', title: 'Realistic variation without real customer data'},
  {id: 'injection', slug: 'trust-boundaries', title: 'Adversarial and prompt-injection testing'},
  {id: 'properties', slug: 'relationships-between-cases', title: 'Property and metamorphic test ideas'},
  {id: 'grounded', slug: 'grounded-answers', title: 'Unknown answers are a useful test outcome'},
  {id: 'playwright', slug: 'repeatable-execution', title: 'Playwright turns reviewed ideas into checks'},
  {id: 'triage', slug: 'failure-analysis', title: 'Faster regression triage, not automatic blame'},
  {id: 'agent-safety', slug: 'agent-safety', title: 'Test actions, permissions, and stopping behavior'},
];

export const techniqueUrl = technique => `/techniques/${technique.slug}`;
export function techniqueForPath(path) {
  return techniques.find(technique => techniqueUrl(technique) === path.replace(/\/$/, ''));
}