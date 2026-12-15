import test from 'node:test';
import assert from 'node:assert/strict';
import { trialScope, trialReminder, updateTrialLedger, TRIAL_REMINDER_MS } from '../src/plus-trial-reminder.mjs';

const expiry = Date.UTC(2026,11,31);
const localExpiry = expiry + 3600000;
const trial = { status:'trial', appAccountToken:'tester', trialEndsAt:expiry, validUntil:localExpiry };
const scope = trialScope(trial, true);
const initial = updateTrialLedger(scope, null, ['outlook', 'feeRefunds', 'passcode', 'feeRefunds']);

test('reminder starts at seven days, uses the server-derived deadline and ends at expiration', () => {
  assert.equal(trialReminder(trial, true, initial, localExpiry-TRIAL_REMINDER_MS-1), null);
  assert.deepEqual(trialReminder(trial, true, initial, localExpiry-TRIAL_REMINDER_MS), {
    endsAt:expiry, features:['Fee Refund Request and follow-ups','Money outlook and forecasts'],
  });
  assert.ok(trialReminder(trial, true, initial, localExpiry-1));
  assert.equal(trialReminder(trial, true, initial, localExpiry), null);
});
test('paid, Basic, unverified, and other accounts never see the reminder', () => {
  for (const status of ['paid', 'basic']) assert.equal(trialScope({...trial,status}, true), null);
  assert.equal(trialScope(trial, false), null);
  assert.equal(trialReminder({...trial,appAccountToken:'another'}, true, initial, localExpiry-1), null);
  assert.equal(trialReminder(trial, true, null, localExpiry-1), null);
});
test('dismissal survives restart, stays with the same trial, and does not fake feature history', () => {
  assert.deepEqual(updateTrialLedger(scope, null, []).used, []);
  const dismissed = updateTrialLedger(scope, initial, ['printCalendar'], true);
  assert.equal(trialReminder(trial, true, JSON.parse(JSON.stringify(dismissed)), localExpiry-1), null);
  assert.equal(updateTrialLedger('other:42', dismissed).dismissed, false);
  assert.equal(updateTrialLedger(scope, dismissed), dismissed);
});
