import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBillText, reviewedScannedBill, duplicateScannedBill } from '../src/bill-scanner.mjs';
import { mirrorBudget } from '../src/smart-mirror.mjs';
import { billShockSnapshot } from '../src/bill-shock.mjs';

test('reviewed bill affects Safe to Spend and Lighthouse once, not while it is only an OCR draft', () => {
  const finance = {balance: 300.15, buffer: 50.10, nextPaycheck: 1000,
    nextPaycheckDate:'2026-12-25', payFrequency:'Biweekly',
    bills: [{name:'Phone',amount:'25.00',dueDate:'2026-12-24',paid:true}],
    debts:[{name:'Card',minimum:25,balance:500}]};
  const draft = parseBillText('Biller: City Utility\nAccount number: 0000-2222-0007\nAmount Due: $100.05 Due Date: Dec. 24, 2026');
  assert.equal(mirrorBudget(finance).available,225.05);
  assert.equal(billShockSnapshot(finance,new Date(2026,11,23)).bills.length,0);
  const reviewed = reviewedScannedBill(draft);
  assert.equal(reviewed.accountNumberLast4,'0007');
  assert.equal(JSON.stringify(reviewed).includes('0000-2222'),false);
  const saved = {...finance,bills:[...finance.bills,{...reviewed,id:'reviewed'}]};
  assert.equal(duplicateScannedBill(reviewed,saved.bills),true);
  assert.equal(mirrorBudget(saved).available,125);
  assert.equal(billShockSnapshot(saved,new Date(2026,11,23)).bills.length,1);
  const markedPaid = {...saved,bills:saved.bills.map(b=>b.id==='reviewed'?{...b,paid:true}:b)};
  assert.equal(mirrorBudget(markedPaid).available,225.05);
  assert.equal(billShockSnapshot(markedPaid,new Date(2026,11,23)).bills.length,0);
});
