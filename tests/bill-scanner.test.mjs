import test from 'node:test';
import assert from 'node:assert/strict';
import { billDate, parseBillText, reviewedScannedBill, duplicateScannedBill } from '../src/bill-scanner.mjs';
import { readBillPhoto } from '../src/bill-photo-flow.mjs';

test('scan extracts labeled amounts and dates without retaining raw account data', () => {
  const draft = parseBillText('Acme Electric\nAccount number: 123456789012\nMinimum payment: $5.00\nAmount Due: $123.45\nTotal Amount Due\n$145.67\nDue Date: November 7, 2026');
  assert.deepEqual(draft, {name:'Acme Electric', amount:'145.67', due:'2026-11-07', accountNumberLast4:'9012', notes:''});
  assert.equal(parseBillText('Vendor: City Water\nAccount ending in 1234\nBalance Due: $1,234.50\nPay by\n11/30/2026').accountNumberLast4, '1234');
  assert.equal(parseBillText('Vendor: City Water\nAccount ****9876').accountNumberLast4, '9876');
});
test('ambiguous OCR values stay empty and missing dates are never invented', () => {
  assert.equal(parseBillText('Total Due: $10.00\nTotal Due: $20.00').amount, '');
  assert.equal(parseBillText('Due date: 2026-10-30\nDue date: 2026-11-30').due, '');
  assert.equal(parseBillText('Total Due: -$10.00').amount, '');
  assert.equal(parseBillText('Total Due -$10.00').amount, '');
  assert.equal(parseBillText('Total Due: 123456789012').amount, '');
  assert.equal(parseBillText('Due date: Nov 12').due, '');
  assert.equal(billDate('2026-02-29'), '');
  assert.equal(billDate('2028-02-29'), '2028-02-29');
  assert.equal(billDate('13/1/2026'), '');
});
test('review requires valid values and saves only a whitelist of reviewed fields', () => {
  const draft = {name:' Internet ', amount:'$75.50', due:'2026-11-03', accountNumberLast4:'1234', uri:'private.jpg', raw:'private full bill'};
  const bill = reviewedScannedBill(draft);
  assert.equal(bill.source, 'Billiam photo scan');
  assert.equal(bill.confidence, 'Reviewed by you');
  assert.equal(bill.name, 'Internet');
  assert.equal(bill.raw, undefined); assert.equal(bill.uri, undefined);
  for (const fields of [{amount:'0'}, {amount:'-5'}, {amount:'NaN'}, {due:''}, {due:'2026-02-31'}, {name:' '}, {accountNumberLast4:'1234567'}]) {
    assert.throws(() => reviewedScannedBill({...draft, ...fields}));
  }
  assert.equal(duplicateScannedBill(bill, [{name:' INTERNET ', amount:75.5, dueDate:'11/03/2026'}]), true);
  assert.equal(duplicateScannedBill(bill, [{...bill, due:'2026-12-03', dueDate:'2026-12-03'}]), false);
});
function device(overrides = {}) {
  const removed = [], calls = [];
  return {removed, calls, cacheDirectory:'file:///cache/', cameraPermission:async () => ({granted:true}),
    pick:async source => {calls.push(source); return {assets:[{uri:'file:///cache/original.jpg'}]};},
    normalize:async () => ({uri:'file:///cache/normalized.jpg'}), recognize:async () => ({text:'Amount due: $10.00'}),
    remove:async uri => removed.push(uri), ...overrides};
}
test('photo workflow reads on device and cleans both cache copies', async () => {
  const d = device();
  assert.equal(await readBillPhoto('camera',d), 'Amount due: $10.00');
  assert.deepEqual(d.removed.sort(), ['file:///cache/normalized.jpg','file:///cache/original.jpg']);
});
test('photo denial and cancellation do not run OCR', async () => {
  const denied = device({cameraPermission:async () => ({granted:false})});
  await assert.rejects(readBillPhoto('camera',denied), /Camera access is off/);
  assert.deepEqual(denied.calls, []);
  const canceled = device({pick:async () => ({canceled:true}), normalize:async () => {throw Error('must not normalize');}});
  assert.equal(await readBillPhoto('library', canceled), null);
});
test('OCR failure still cleans cache and never deletes original library photos', async () => {
  const d = device({pick:async () => ({assets:[{uri:'file:///photos/original.jpg'}]}), recognize:async () => {throw Error('OCR unavailable');}});
  await assert.rejects(readBillPhoto('library',d), /OCR unavailable/);
  assert.deepEqual(d.removed, ['file:///cache/normalized.jpg']);
  const empty = device({recognize:async () => ({text:'  '})});
  await assert.rejects(readBillPhoto('library',empty), /could not read/);
  assert.equal(empty.removed.length, 2);
});

test('autofill reads clear labels on one OCR row and values split across lines', () => {
  const compact = parseBillText('Biller: City Utility\r\nAmount Now Due: $128.25 USD   Payment Due Date: Jan. 9, 2027');
  assert.equal(compact.name, 'City Utility');
  assert.equal(compact.amount, '128.25');
  assert.equal(compact.due, '2027-01-09');
  const split = parseBillText('City Utility\nTotal Due: $\n94.51\nDue on\n01-12-2027');
  assert.equal(split.amount, '94.51');
  assert.equal(split.due, '2027-01-12');
  assert.equal(billDate('01.12.2027'), '2027-01-12');
  assert.equal(billDate('01/12-2027'), '');
});

test('autofill skips past due, minimum payments and conflicting masked accounts', () => {
  const draft = parseBillText('City Utility\nPast amount due: $50.00\nMinimum payment due: $25.00\nStatement date: 12/18/2026\nAccount ****1234\nAccount ****9876');
  assert.equal(draft.amount, '');
  assert.equal(draft.due, '');
  assert.equal(draft.accountNumberLast4, '');
});

test('PDF and image imports use the same improved autofill', async () => {
  const { processBillAssets } = await import('../src/bill-import-flow.mjs');
  const text = 'Biller: City Utility\nAccount number: 1200-0042\nAmount Now Due: $128.25   Pay by: January 9, 2027';
  const dev = {makeFolder:async () => 'file:///example/', readPDF:async () => [{text}], normalize:async () => ({uri:'fixture.jpg'}), recognize:async () => ({text}), remove:async () => {}};
  const outputs = await processBillAssets([{uri:'fixture.pdf', name:'fixture.pdf'}, {uri:'fixture.jpg'}], dev);
  for (const result of outputs) {
    assert.equal(result.draft.name, 'City Utility');
    assert.equal(result.draft.accountNumberLast4, '0042');
    assert.equal(result.draft.amount, '128.25');
    assert.equal(result.draft.due, '2027-01-09');
  }
});

test('biller labels and account formats autofill without exposing the full number', () => {
  const draft = parseBillText('Statement\nService Provider:\nCity Power & Light LLC\nAccount No.\n1200-4490-0042\nTotal Due: $90.25\nDue Date: 2027-01-05');
  assert.equal(draft.name, 'City Power & Light LLC');
  assert.equal(draft.accountNumberLast4, '0042');
  assert.equal(JSON.stringify(draft).includes('1200'), false);
  assert.equal(reviewedScannedBill(draft).accountNumberLast4, '0042');
  assert.equal(parseBillText('Acct #: XX-XX-9051').accountNumberLast4, '9051');
  assert.equal(parseBillText('Account: 0007').accountNumberLast4, '0007');
  assert.equal(parseBillText('Account number: 01/06/2027\nInvoice number: 99044809').accountNumberLast4, '');
  assert.equal(parseBillText('Account number: 99044809\nAcct ****7700').accountNumberLast4, '');
  assert.equal(parseBillText('Biller: City Power\nService Provider: Other Water').name, '');
  assert.equal(parseBillText('Bill To:\nJane Example\n101 Main Street\nStatement').name, '');
});

test('hyphenated dates are not account numbers even when OCR puts them after the account label', () => {
  for (const text of ['Account number:\n01-06-2027', 'Account number: 2027-01-06', 'Account number: 2027 - 01 - 06']) {
    assert.equal(parseBillText(text).accountNumberLast4, '');
  }
  assert.equal(parseBillText('Account number: 1200-4490-0042').accountNumberLast4, '0042');
});

test('an unlabeled recipient-first mailing block is not the bill name', () => {
  assert.equal(parseBillText('Sam Example\n101 Main Street\nCity Utility\nTotal Due: $90.25').name, 'City Utility');
  assert.equal(parseBillText('Sam Example\n101 Main St\nSpringfield\nTotal Due: $90.25').name, '');
});

test('clear inline amount and due date autofill even without colons', () => {
  const draft = parseBillText('Amount due $94.51   Due date 01/12/2027');
  assert.equal(draft.amount, '94.51');
  assert.equal(draft.due, '2027-01-12');
  assert.equal(parseBillText('Amount Due $94.51 Minimum payment due date 01/12/2027').due, '');
});
