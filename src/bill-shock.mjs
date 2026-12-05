import { buildCalendar, dateKey, readDate } from './paycheck-calendar.mjs';
import { billDate, reminderSettings, REMINDER_PREFIX } from './bill-reminders.mjs';

// Compare calendar days, not elapsed hours: daylight saving changes must not
// turn a two-day gap into one day (or three).
const dayNumber = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export function billShockSnapshot(finance, now = new Date()) {
  const today = readDate(now);
  const calendar = buildCalendar(finance, today, 4);
  const paydays = calendar.events.filter(event => event.type === 'pay');
  let needsDate = 0;
  const bills = [];
  for (const bill of finance.bills || []) {
    if (bill.paid === true || String(bill.status).toLowerCase() === 'paid') continue;
    const due = billDate(bill.dueDate || bill.due);
    if (!due) { needsDate++; continue; }
    if (due < today) continue;
    const payday = paydays.find(event => {
      const gap = dayNumber(readDate(event.date)) - dayNumber(due);
      return gap === 1 || gap === 2;
    });
    if (payday) bills.push({ ...bill, dueDate: dateKey(due), payday: payday.date,
      daysBeforePayday: dayNumber(readDate(payday.date)) - dayNumber(due) });
  }
  return { configured: calendar.configured, needsDate,
    bills: bills.sort((a, b) => a.dueDate.localeCompare(b.dueDate)) };
}

export function planBillShock(finance, settings, now = new Date()) {
  if (!finance || settings?.enabled !== true) return [];
  const time = reminderSettings(settings);
  const dates = new Map();
  for (const bill of billShockSnapshot(finance, now).bills) {
    // An early lookout and a final heads-up share one private notice per day.
    for (const leadDays of [28, 1]) {
      const date = readDate(bill.dueDate);
      date.setDate(date.getDate() - leadDays);
      date.setHours(time.hour, time.minute, 0, 0);
      if (date <= now) continue;
      const timestamp = date.getTime();
      dates.set(timestamp, { identifier: `${REMINDER_PREFIX}lighthouse-${timestamp}`, date,
        content: { title: 'A quiet light from Wyatt & Tomas',
          body: 'There’s something to plan before payday. Visit your lighthouse when you have a moment.',
          data: { kind: 'payplace-bill-shock' }, sound: false } });
    }
  }
  // Annie uses up to 48 slots; leave room under iOS's 64 pending-notification limit.
  return [...dates.values()].sort((a, b) => a.date - b.date).slice(0, 12);
}

export function lighthouseDeliveryTime(notification) {
  const request = notification?.request;
  if (request?.content?.data?.kind !== 'payplace-bill-shock') return 0;
  // Our local notification identifier contains its scheduled Unix time in milliseconds.
  const prefix = REMINDER_PREFIX + 'lighthouse-';
  if (!request.identifier?.startsWith(prefix)) return 0;
  const timestamp = Number(request.identifier.slice(prefix.length));
  return Number.isSafeInteger(timestamp) && timestamp > 0 ? timestamp : 0;
}
