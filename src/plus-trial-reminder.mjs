export const TRIAL_REMINDER_KEY = '@payplace_plus_trial_reminder_v1';
export const TRIAL_REMINDER_MS = 7 * 86400000;

const features = Object.freeze({
  lighthouse: 'Lighthouse Bill Shock alerts',
  feeRefunds: 'Fee Refund Request and follow-ups',
  debt: 'Advanced debt payoff strategies',
  micropayments: 'Extra payment tracker',
  extraCalendar: 'Extra Paycheck Calendar',
  outlook: 'Money outlook and forecasts',
  printCalendar: 'Printable monthly calendar',
});

export function trialScope(data, hasAccess) {
  return hasAccess && data?.status === 'trial' && data.appAccountToken &&
    Number.isSafeInteger(data.trialEndsAt) && data.trialEndsAt > 0
    ? data.appAccountToken + ':' + data.trialEndsAt : null;
}

export function trialReminder(data, hasAccess, ledger, now) {
  const scope = trialScope(data, hasAccess);
  const left = data?.validUntil - now;
  if (!scope || !Number.isFinite(left) || left <= 0 || left > TRIAL_REMINDER_MS ||
      ledger?.scope !== scope || ledger.dismissed) return null;
  return {
    endsAt: data.trialEndsAt,
    features: trialFeatureLabels(ledger.used),
  };
}

export function trialFeatureLabels(used) {
  return Object.entries(features).filter(([id]) => Array.isArray(used) && used.includes(id)).map(([, label]) => label);
}

export function updateTrialLedger(scope, previous, ids = [], dismiss = false) {
  const prior = previous?.scope === scope ? previous : null;
  const used = Object.keys(features).filter(id => prior?.used?.includes?.(id) || ids.includes(id));
  const dismissed = dismiss || prior?.dismissed === true;
  if (prior && prior.dismissed === dismissed && Array.isArray(prior.used) &&
      prior.used.length === used.length && used.every((id, i) => prior.used[i] === id)) return prior;
  return { scope, used, dismissed };
}
