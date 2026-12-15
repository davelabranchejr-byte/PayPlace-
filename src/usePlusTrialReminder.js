import { useCallback, useEffect, useRef, useState } from 'react';
import storage from './secure-storage';
import { trialReminder, trialScope, updateTrialLedger, TRIAL_REMINDER_KEY } from './plus-trial-reminder.mjs';

export default function usePlusTrialReminder(plus, enabled, usage, now, deleting) {
  const scope = enabled ? trialScope(plus.data, plus.access) : null;
  const current = useRef(null);
  const activeScope = useRef(scope);
  activeScope.current = scope;
  const [ledger, setLedger] = useState(null);
  useEffect(() => {
    let active = true;
    current.current = null;
    setLedger(null);
    if (scope) storage.getItem(TRIAL_REMINDER_KEY).then(raw => {
      if (!active || activeScope.current !== scope || deleting.current) return;
      let stored;
      try { stored = raw ? JSON.parse(raw) : null; } catch { /* tracking cannot affect membership */ }
      current.current = updateTrialLedger(scope, stored);
      setLedger(current.current);
    }).catch(() => {}); // Don't show an untracked prompt if storage is unreadable.
    return () => { active = false; };
  }, [scope, deleting]);
  const update = useCallback((ids, dismiss) => {
    const prior = current.current;
    if (!scope || activeScope.current !== scope || prior?.scope !== scope || deleting.current) return;
    const next = updateTrialLedger(scope, prior, ids, dismiss);
    if (next === prior) return;
    current.current = next;
    setLedger(next);
    storage.setItem(TRIAL_REMINDER_KEY, JSON.stringify(next)).catch(() => {});
  }, [scope, deleting]);
  useEffect(() => {
    if (usage && ledger?.scope === scope) update(usage.split(' '), false);
  }, [usage, ledger?.scope, scope, update]);
  const recordPrint = useCallback(() => update(['printCalendar'], false), [update]);
  return {
    notice: scope && ledger?.scope === scope ? trialReminder(plus.data, plus.access, ledger, now) : null,
    dismiss: () => update([], true),
    recordPrint,
  };
}
