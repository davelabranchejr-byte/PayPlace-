import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBillText} from '../src/bill-scanner.mjs';
import {parseBreakdown,reviewBilliamDraft} from '../src/billiam-tools.mjs';
import {visionBillText} from '../src/bill-ocr-layout.mjs';
import {processBillAssets} from '../src/bill-import-flow.mjs';
import {readBillPhoto} from '../src/bill-photo-flow.mjs';

// Entirely fictional utility and values, modeled on common two-column statements.
// No customer details or real statement images appear in the fixture.
const statement = [
  'Example Water ACCOUNT SUMMARY',
  'P.O. Box 42  Account Number - Customer ID 87654321 - 654321',
  'Sample City, ZZ 00000  Bill Date 02/01/2027',
  'Previous Balance $98.00',
  'Penalties $9.80',
  'Payments received since last bill -107.80',
  'Current Charges - Services $125.40',
  'Total Charges Due by 5PM on 03/02/2027 $125.40',
  'Total Charges Due after 5PM on 03/02/2027 $137.94',
  'Account Number - Customer ID',
  '87654321 - 654321',
  'Statement Number 9123456',
  'Charges Due by 5PM on:',
  '03/02/2027',
  'Amount Due: $125.40',
].join('\n');

const expected={name:'Example Water',amount:'125.40',due:'2027-03-02',accountNumberLast4:'4321',notes:''};
const expectedBreakdown={currentCharges:'125.40',lateFees:'9.80',previousBalance:'98.00',paymentsReceived:'107.80'};

function verify(draft) {
  for (const [key,value] of Object.entries(expected)) assert.equal(draft[key],value,key);
  for (const [key,value] of Object.entries(expectedBreakdown)) assert.equal(draft.breakdown[key],value,key);
  assert.equal(draft.breakdown.pastDue,'');
  const saved=reviewBilliamDraft(draft);
  assert.equal(saved.amount,'125.40');
  assert.doesNotMatch(JSON.stringify(saved),/87654321|654321|9123456/);
}

test('utility table reads deadline, pre-penalty total, distinct account suffix, and itemized figures',()=>{
  verify({...parseBillText(statement),breakdown:parseBreakdown(statement)});
  assert.equal(parseBillText('Example Water\nTotal Charges Due after 5PM on 03/02/2027 $137.94').amount,'');
  assert.equal(parseBillText('Example Water\nTotal Charges Due after 5PM on 03/02/2027 $137.94').due,'');
  assert.equal(parseBillText('Account Number - Customer ID 87654321 - 654321\nAccount Number - Customer ID 87654322 - 654322').accountNumberLast4,'');
  assert.equal(parseBillText('Account Number - Customer ID 87654321654321').accountNumberLast4,'');
  assert.equal(parseBillText('Minimum payment  Amount due $5.00').amount,'');
  assert.equal(parseBillText('Total Charges Due by 5PM on 03/02/2027 $125.40\nTotal Amount Due $150.00').amount,'');
  assert.equal(parseBreakdown('Previous Balance $98.00').pastDue,'');
  assert.equal(parseBreakdown('Penalties $9.80\nPenalties $8.00').lateFees,'');
});
const box=(text,x,y,width=.23,height=.016)=>({text,x,y,width,height});
const observations=[
  box('Example Water',.10,.05,.20),box('ACCOUNT SUMMARY',.60,.05,.25),
  box('P.O. Box 42',.10,.08,.19),box('Account Number - Customer ID',.48,.08,.29),box('87654321 - 654321',.80,.08,.18),
  box('Sample City, ZZ 00000',.10,.11,.29),box('Bill Date',.48,.11,.20),box('02/01/2027',.82,.11,.12),
  box('Previous Balance',.48,.14,.27),box('$98.00',.82,.14,.12),
  box('Penalties',.48,.17,.27),box('$9.80',.82,.17,.12),
  box('Payments received since last bill',.48,.20,.30),box('-107.80',.82,.20,.12),
  box('Current Charges - Services',.48,.23,.30),box('$125.40',.82,.23,.12),
  box('Total Charges Due by 5PM on 03/02/2027',.48,.26,.33),box('$125.40',.82,.26,.12),
  box('Total Charges Due after 5PM on 03/02/2027',.48,.29,.33),box('$137.94',.82,.29,.12),
  box('Amount Due:',.48,.8,.3),box('$125.40',.82,.8,.12),
];
test('Vision-style two-column layout and both import routes fill the same draft',async()=>{
  const vision=visionBillText(observations);
  const adapter={cacheDirectory:'cache/',cameraPermission:async()=>({granted:true}),pick:async()=>({assets:[{uri:'fixture.jpg'}]}),normalize:async asset=>asset,recognize:async()=>vision,makeFolder:async()=> 'cache/fixture/',readPDF:async()=>[{text:statement}],remove:async()=>{}};
  const photo=await readBillPhoto('camera',adapter);
  verify({...parseBillText(photo),breakdown:parseBreakdown(photo)});
  for(const result of await processBillAssets([{uri:'fixture.jpg'},{uri:'fixture.pdf',name:'fixture.pdf'}],adapter))verify(result.draft);
});
