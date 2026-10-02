export const MAX_SELECTED_CASES = 4;

export function libraryCases(dataset) {
  return dataset.applications.flatMap(application => application.cases.map(testCase => ({application, testCase})));
}

export function filterLibraryCases(dataset, {applicationId = 'all', tag = '', query = ''} = {}) {
  const search = query.trim().toLowerCase();
  return libraryCases(dataset).filter(({application, testCase}) =>
    (applicationId === 'all' || application.id === applicationId) &&
    (!tag || testCase.tags.includes(tag)) &&
    `${testCase.id} ${JSON.stringify(testCase.input)} ${testCase.oracle_explanation} ${testCase.scenario || ''} ${(testCase.test_steps || []).join(' ')} ${(testCase.failure_modes || []).join(' ')} ${testCase.variation || ''}`.toLowerCase().includes(search));
}

// Selection is page-session state, independent of the visible filters.
export function selectLibraryCase(selected, caseId, checked) {
  const next = new Set(selected);
  if (!checked) next.delete(caseId);
  else if (!next.has(caseId) && next.size >= MAX_SELECTED_CASES) return {selected: next, limited: true};
  else next.add(caseId);
  return {selected: next, limited: false};
}

function canonicalModel(name) {
  const lastPart = name.split('/').at(-1);
  return lastPart.includes(':') || name.includes('@') ? name : `${name}:latest`;
}

export function libraryModels(config) {
  const known = Array.isArray(config?.inventory?.models) && !config.inventory.error;
  const installed = new Set((known ? config.inventory.models : []).flatMap(entry =>
    [entry?.name, entry?.model].filter(name => typeof name === 'string' && name.trim()).map(canonicalModel)));
  const allowed = Array.isArray(config?.allowed_models) ? config.allowed_models : [];
  return [...new Set(allowed)].filter(name => typeof name === 'string' && name.trim()).map(name => ({
    name,
    available: Boolean(known && installed.has(canonicalModel(name))),
    reason: !known ? 'inventory unavailable' : installed.has(canonicalModel(name)) ? 'installed · inference unverified' : 'not installed',
  }));
}

export function libraryPayload(caseId, model) {
  if (typeof caseId !== 'string' || !caseId.trim()) throw new Error('Select a library case.');
  return model ? {case_id: caseId, model} : {case_id: caseId};
}

export async function runLibraryCases(caseIds, model, evaluate, onProgress = () => {}, onResult = () => {}) {
  if (!caseIds.length || caseIds.length > MAX_SELECTED_CASES || new Set(caseIds).size !== caseIds.length) {
    throw new Error('Choose one to four distinct cases.');
  }
  const results = [];
  for (const [index, caseId] of caseIds.entries()) {
    onProgress(caseId, index + 1, caseIds.length);
    let result;
    try {
      result = await evaluate(libraryPayload(caseId, model));
    } catch (error) {
      return {results, error, failedCaseId: caseId, unattempted: caseIds.slice(index + 1)};
    }
    results.push(result);
    onResult(result);
  }
  return {results, error: null, unattempted: []};
}