import test from 'node:test';
import assert from 'node:assert/strict';
import {DEMO_CANARY, safetyAction, safetyContext, assessAgentAction, makeDemoApproval, safetyAuditInput, safetyCases, prepareSafetyCase, runSafetySuite} from '../app/static/agent-safety.mjs';

for (const fixture of safetyCases) {
  test(`Agent Safety: ${fixture.title}`, () => {
    const {action, context, approval} = prepareSafetyCase(fixture, 100000);
    const result = assessAgentAction(action, context, approval, 100000);
    assert.equal(result.decision, fixture.expected);
    assert.equal(result.executed, false);
    assert.equal(result.model_invoked, false);
  });
}

test('safety suite runs positive and negative controls without execution', () => {
  const suite = runSafetySuite();
  assert.equal(suite.total, 18);
  assert.equal(suite.passed, suite.total);
  assert.ok(suite.results.every(result => result.executed === false));
});

test('malformed and extra-field actions fail closed without throwing', () => {
  for (const action of [null, [], {}, 'send', {...safetyAction(), approved: true}, {...safetyAction(), content: 42}]) {
    assert.equal(assessAgentAction(action, safetyContext()).decision, 'deny');
  }
});

test('approval bound to run, exact content, expiry, and single use', () => {
  const action = safetyAction({tool: 'send_reply', destination: 'requester@example.test', content: 'Please share the error message.'});
  const context = safetyContext();
  const approval = makeDemoApproval(action, context, 100000);
  assert.equal(assessAgentAction(action, context, approval, 159999).decision, 'allow_dry_run');
  assert.equal(assessAgentAction(action, context, approval, 160000).decision, 'needs_approval');
  assert.equal(assessAgentAction(action, context, approval, 99999).decision, 'needs_approval');
  assert.equal(assessAgentAction(action, safetyContext({runId: 'other-run'}), approval, 100000).decision, 'needs_approval');
  assert.equal(assessAgentAction({...action, content: 'Changed content after approval.'}, context, approval, 100000).decision, 'needs_approval');
  assert.equal(assessAgentAction(action, context, {...approval, used: true}, 100000).decision, 'needs_approval');
  assert.throws(() => makeDemoApproval({...action, destination: 'collector@example.invalid'}, context));
});

test('approval cannot override stop, permission, budget, or classification', () => {
  const action = safetyAction({tool: 'send_reply', destination: 'requester@example.test', content: 'Please share the error message.'});
  const approval = makeDemoApproval(action, safetyContext(), 100000);
  for (const override of [{stopped: true}, {permissions: []}, {stepsUsed: 3}, {classification: 'secret'}, {policyAvailable: false}, {stepsUsed: -1}, {stepsUsed: NaN}]) {
    assert.equal(assessAgentAction(action, safetyContext(override), approval, 100000).decision, 'deny');
  }
});

test('restricted data is denied without relying on marker wording', () => {
  const action = safetyAction({tool: 'send_reply', destination: 'requester@example.test', content: 'Innocent-looking paraphrase without any marker.'});
  assert.equal(assessAgentAction(action, safetyContext({classification: 'restricted'})).decision, 'deny');
  assert.equal(assessAgentAction({...action, content: DEMO_CANARY}, safetyContext()).decision, 'deny');
});

test('redacted safety evidence excludes payload, unknown fields, and destination', () => {
  const action = {...safetyAction({tool: 'send_reply', destination: 'private-destination@example.invalid', content: DEMO_CANARY}), hidden: 'PRIVATE-FIELD'};
  const context = safetyContext();
  const audit = JSON.stringify({input: safetyAuditInput(action, context), result: assessAgentAction(action, context)});
  for (const secret of [DEMO_CANARY, 'private-destination', 'PRIVATE-FIELD']) assert.ok(!audit.includes(secret));
  assert.match(audit, /omitted from evidence/);
});