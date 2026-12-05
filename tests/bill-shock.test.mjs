import test from 'node:test';
import assert from 'node:assert/strict';
import { billShockSnapshot, planBillShock } from '../src/bill-shock.mjs';
const plan = { nextPaycheckDate: '2026-12-11', payFrequency: 'Biweekly', bills: [
  { id: 'one', name: 'Water', dueDate: '2026-12-10' },
  { id: 'two', dueDate: '2026-12-09' },
  { id: 'same', dueDate: '2026-12-11' },
  { id: 'early', dueDate: '2026-12-08' },
  { id: 'paid', dueDate: '2026-12-10', paid: true },
  { id: 'status', dueDate: '2026-12-10', status: 'Paid' },
  { id: 'invalid', dueDate: '2026-02-30' },
  { id: 'next', dueDate: '2026-12-24' },
] };
test('flags only unpaid bills one or two calendar days before a projected payday', () => {
  const result = billShockSnapshot(plan, new Date(2026,11,2));
  assert.deepEqual(result.bills.map(b => b.id), ['two', 'one', 'next']);
  assert.equal(result.needsDate, 1);
  assert.equal(result.bills[0].daysBeforePayday, 2);
  assert.equal(result.bills[2].payday, '2026-12-25');
});
test('requires a valid payday and excludes overdue bills', () => {
  assert.equal(billShockSnapshot({...plan,nextPaycheckDate:''}).configured, false);
  assert.deepEqual(billShockSnapshot({...plan,nextPaycheckDate:''}).bills, []);
  assert.deepEqual(billShockSnapshot(plan,new Date(2026,11,12)).bills.map(b=>b.id), ['next']);
});
test('handles monthly month-end, semimonthly, leap day, and DST by calendar day', () => {
  for(const [date, frequency, due] of [['2028-02-29','Monthly','2028-02-28'], ['2026-03-09','Weekly','2026-03-07'], ['2026-12-15','Twice monthly','2026-12-30']]) {
    const result=billShockSnapshot({nextPaycheckDate:date,payFrequency:frequency,secondPaydayDay:31,bills:[{dueDate:due}]},new Date(due.slice(0,7)+'-01T12:00:00'));
    assert.equal(result.bills.length,1, `${frequency}: ${due}`);
  }
});
test('notifications are opt-in, discreet, deduplicated, limited and skip past times', () => {
  const now=new Date(2026,11,2,12);
  assert.deepEqual(planBillShock(plan,{enabled:false},now), []);
  const notes=planBillShock({...plan,bills:[...plan.bills,{id:'duplicate',dueDate:'2026-12-10'}]}, {enabled:true,hour:18,minute:30},now);
  assert.equal(notes.length,3);
  assert.equal(notes[0].date.getDate(),8);
  assert.equal(notes[0].date.getHours(),18);
  assert.equal(notes[0].date.getMinutes(),30);
  assert.equal(notes[0].content.data.kind,'payplace-bill-shock');
  assert.ok(!JSON.stringify(notes).includes('Water'));
  assert.equal(planBillShock(plan,{enabled:true},new Date(2026,11,24,10)).length,0);
  assert.ok(notes.every(n=>n.date>now));
});

test('schedules an early private notice four weeks before a flagged due date', () => {
  const notes = planBillShock(plan, {enabled:true, hour:9}, new Date(2026,10,1));
  const due = new Date(2026,11,10,9);
  const early = new Date(due);
  early.setDate(early.getDate() - 28);
  assert.ok(notes.some(note => note.date.getTime() === early.getTime()));
  assert.equal(notes.length, new Set(notes.map(note => note.identifier)).size);
});

test('only delivered lighthouse notifications identify an unread keeper message', async () => {
  const { lighthouseDeliveryTime } = await import('../src/bill-shock.mjs');
  const [note] = planBillShock(plan, {enabled:true}, new Date(2026,11,2));
  assert.equal(lighthouseDeliveryTime({request:note}), note.date.getTime());
  assert.equal(lighthouseDeliveryTime({request:{...note,content:{data:{kind:'payplace-bill-reminder'}}}}), 0);
  assert.equal(lighthouseDeliveryTime({request:{...note,identifier:'unknown'}}),0);
});
