// Qualitative selection guidance from linked model cards, checked 2026-10-01.
// Technique mappings are teaching suggestions, not measured rankings.
export const models = [
  {tag: 'qwen2.5:0.5b', name: 'Qwen 2.5 · 0.5B', license: 'Apache 2.0', size: '398 MB',
    strengths: 'Compact instruction-following baseline; the Qwen 2.5 family emphasizes structured output and multilingual text.',
    exercise: 'Generate short title variations, then count their lengths with deterministic checks.',
    caution: 'Small capacity is a useful baseline, not a guarantee of valid JSON or correct labels.',
    runtime: 'Validate the exact tag and structured-output behavior on your runtime.', techniques: ['coverage', 'synthetic', 'model']},
  {tag: 'qwen2.5:1.5b', name: 'Qwen 2.5 · 1.5B', license: 'Apache 2.0', size: '986 MB',
    strengths: 'Small general-purpose instruction model; family strengths include structured data, JSON generation, and multilingual instructions.',
    exercise: 'Compare access, incident, and ambiguous tickets with the same approved labels.',
    caution: 'The lab default is a starting point, not a benchmark winner. Inspect policy accuracy separately from syntax.',
    runtime: 'Validate the exact tag and structured-output behavior on your runtime.', techniques: ['coverage', 'model', 'synthetic', 'grounded']},
  {tag: 'phi4-mini', name: 'Phi-4 Mini · 3.8B', license: 'MIT', size: '2.5 GB',
    strengths: 'Designed for compact reasoning, especially math and logic, with multilingual instructions and function calling.',
    exercise: 'Propose boundary cases and arithmetic invariants; check them against the ticket and cart contracts.',
    caution: 'Factual knowledge is limited. Tool-call generation never grants permission to execute a tool.',
    runtime: 'Ollama 0.5.13+ required by the model page; the deployment default 0.5.4 is too old.', techniques: ['coverage', 'properties', 'agent-safety'],
    extraSource: 'https://huggingface.co/microsoft/Phi-4-mini-instruct'},
  {tag: 'llama3.2:3b', name: 'Llama 3.2 · 3B', license: 'Llama 3.2 Community License + acceptable-use terms', size: '2.0 GB',
    strengths: 'Text-only multilingual dialogue, summarization, prompt rewriting, and retrieval-oriented tasks.',
    exercise: 'Draft themes from synthetic notes and trace each claim back to an observation or knowledge source.',
    caution: 'A summary can invent support. Citation existence alone does not establish that a claim is grounded.',
    runtime: 'Validate the exact tag and structured-output behavior on your runtime.', techniques: ['research', 'synthetic', 'grounded', 'model']},
  {tag: 'qwen2.5-coder:7b', name: 'Qwen 2.5 Coder · 7B', license: 'Apache 2.0', size: '4.7 GB',
    strengths: 'Code-focused training for generation, code reasoning, and repair.',
    exercise: 'Draft Playwright assertions and metamorphic cart tests; review and execute them independently.',
    caution: 'Larger-family benchmark claims do not transfer to this 7B tag. Generated code is not run by these pages.',
    runtime: 'Validate the exact tag and structured-output behavior on your runtime.', techniques: ['playwright', 'properties', 'triage', 'accessibility']},
  {tag: 'mistral:7b', name: 'Mistral · 7B v0.3', license: 'Apache 2.0', size: '4.4 GB',
    strengths: 'General instruction-following model; v0.3 includes function-calling support.',
    exercise: 'Compare triage drafts and propose tool-action tests for invalid arguments and missing approval.',
    caution: 'Tool support is a capability to test, not a safety property. This lab does not execute model-proposed tools.',
    runtime: 'Validate the exact tag, tool template, and structured output on your runtime.', techniques: ['model', 'agent-safety', 'injection']},
  {tag: 'deepseek-r1:7b', name: 'DeepSeek-R1 Distill-Qwen · 7B', license: 'MIT; Qwen base attribution also applies', size: '4.7 GB',
    strengths: 'Reasoning-oriented distillation for mathematics, code, and logical problem solving.',
    exercise: 'Suggest counterexamples to a proposed invariant and competing explanations for a regression.',
    caution: 'This is the 7B distill, not the full R1 model. Reasoning output may conflict with strict JSON or exhaust token budgets.',
    runtime: 'Verify runtime support and reasoning/final-answer handling before attempting structured-output comparisons.', techniques: ['properties', 'triage', 'coverage']},
  {tag: 'qwen3:4b', name: 'Qwen 3 · 4B', license: 'Apache 2.0', size: '2.5 GB',
    strengths: 'Thinking/non-thinking modes, multilingual instruction following, and tool-oriented capabilities.',
    exercise: 'Compare reviewed paraphrases and adversarial ticket probes under a fixed prompt and inference mode.',
    caution: 'Thinking settings and output parsing must be controlled; no reasoning-mode switch is implemented in this lab.',
    runtime: 'Requires a newer Qwen3-capable Ollama runtime than the deployment default 0.5.4; compatibility is not validated here.', techniques: ['synthetic', 'model', 'injection', 'agent-safety']},
  {tag: 'gemma3:4b', name: 'Gemma 3 · 4B', license: 'Gemma Terms of Use', size: '3.3 GB',
    strengths: 'Multilingual text and image understanding, including question answering and summarization.',
    exercise: 'Draft multilingual usability questions; in a separate vision harness, propose screenshot checks for human review.',
    caution: 'This lab sends text only. Image input, visual testing, and accessibility certification are not implemented.',
    runtime: 'Ollama 0.6+ required by the model page; the deployment default 0.5.4 is too old.', techniques: ['accessibility', 'research', 'grounded']},
].map(model => ({...model, source: `https://ollama.com/library/${model.tag}`}));

export function filterModels(technique = '', query = '') {
  const search = query.trim().toLowerCase();
  return models.filter(model => (!technique || model.techniques.includes(technique)) &&
    `${model.name} ${model.tag} ${model.strengths} ${model.license}`.toLowerCase().includes(search));
}

export function modelAvailability(tag, config) {
  if (!config || !Array.isArray(config.allowed_models)) return 'Availability unknown — configuration unavailable';
  if (!config.allowed_models.includes(tag)) return 'Not enabled in this deployment';
  if (!Array.isArray(config.inventory?.models)) return 'Allowlisted · inventory unavailable';
  const exact = tag.includes(':') ? tag : `${tag}:latest`;
  const installed = config.inventory.models.some(model => [model.name, model.model].includes(exact) || [model.name, model.model].includes(tag));
  return installed ? 'Weights present · inference unverified' : 'Allowlisted · weights not installed';
}