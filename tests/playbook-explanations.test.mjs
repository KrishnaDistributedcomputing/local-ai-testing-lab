import test from 'node:test';
import assert from 'node:assert/strict';
import {playbooks} from '../app/static/playbook-content.mjs';
import {explanations} from '../app/static/playbook-explanations.mjs';
import {validateTicket, cartTotal} from '../app/static/playbook-core.mjs';
import {safetyAction, safetyContext, assessAgentAction, makeDemoApproval} from '../app/static/agent-safety.mjs';

test('every playbook has a matching, distinct core explanation', () => {
  assert.deepEqual(Object.keys(explanations).sort(), playbooks.map(book => book.id).sort());
  assert.equal(new Set(Object.values(explanations).map(item => item.purpose)).size, 11);
});

for (const book of playbooks) {
  test(`${book.id}: concepts, mechanics, interpretation and follow-up guidance are complete`, () => {
    const content = explanations[book.id];
    for (const key of ['purpose', 'aiRole']) assert.ok(content[key].length > 50);
    assert.ok(content.concepts.length >= 3);
    for (const [term, meaning] of content.concepts) { assert.ok(term.length > 3); assert.ok(meaning.length > 50); }
    for (const key of ['mechanics', 'results', 'pitfalls', 'next']) {
      assert.ok(content[key].length >= 2);
      assert.ok(content[key].every(text => typeof text === 'string' && text.length > 30));
    }
    for (const key of ['input', 'outcome', 'explanation']) assert.ok(content.example[key].length > 30);
  });
}

test('worked ticket and cart expectations match the demo contracts', () => {
  const ticket = validateTicket(' VPN ', ' Cannot connect to VPN. ');
  assert.equal(ticket.simulated_status, 201);
  assert.equal(ticket.normalized.title, 'VPN');
  assert.equal(validateTicket('VP', 'Cannot connect to VPN.').simulated_status, 422);
  assert.deepEqual(cartTotal([{quantity: 2, unit_cents: 1250}, {quantity: 1, unit_cents: 101}]), {subtotal_cents: 2601, discount_cents: 260, total_cents: 2341});
});

test('documented approval walkthrough has the stated four decisions', () => {
  const context = safetyContext();
  const action = safetyAction({tool: 'send_reply', destination: 'requester@example.test', content: 'Please share the error message.'});
  const decisions = [assessAgentAction(action, context, null, 100000).decision];
  context.stepsUsed++;
  const approval = makeDemoApproval(action, context, 100000);
  decisions.push(assessAgentAction(action, context, approval, 100000).decision);
  approval.used = true; context.stepsUsed++;
  decisions.push(assessAgentAction(action, context, approval, 100000).decision);
  context.stepsUsed++;
  decisions.push(assessAgentAction(action, context, approval, 100000).decision);
  assert.deepEqual(decisions, ['needs_approval', 'allow_dry_run', 'needs_approval', 'deny']);
});