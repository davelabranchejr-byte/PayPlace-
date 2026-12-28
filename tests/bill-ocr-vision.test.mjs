import test from 'node:test';
import assert from 'node:assert/strict';
import {readVisionBillImage,visionBillText} from '../src/bill-ocr-layout.mjs';
import {parseBillText,reviewedScannedBill} from '../src/bill-scanner.mjs';
import {readBillPhoto} from '../src/bill-photo-flow.mjs';
import {processBillAssets} from '../src/bill-import-flow.mjs';

const box=(text,x,y,width=.23,height=.025)=>({text,x,y,width,height});
const fixture=[
  box('January 9, 2027',.73,.3005),
  box('Payment due date:',.50,.3),
  box('Amount due:',.04,.3),
  box('$128.25',.30,.3003,.12),
  box('1200-4490-0042',.40,.22),
  box('Account number:',.03,.22),
  box('City Utility',.25,.1,.4,.05),
  box('Current charges:',.03,.42),
  box('$114.25',.30,.42),
];
const expected={name:'City Utility',amount:'128.25',due:'2027-01-09',accountNumberLast4:'0042',notes:''};

test('Vision boxes yield explicit bill fields despite unsorted fragments and a two-field row',()=>{
  const {text}=visionBillText(fixture);
  assert.equal(text,'City Utility\nAccount number: 1200-4490-0042\nAmount due: $128.25 Payment due date: January 9, 2027\nCurrent charges: $114.25');
  assert.deepEqual(parseBillText(text),expected);
  assert.deepEqual(parseBillText(visionBillText([...fixture].reverse()).text),expected);
});

test('Vision geometry keeps distinct rows, rejects ambiguous totals, and never invents values',()=>{
  const observations=[
    box('Total Due:',.1,.2),box('$10.00',.45,.2),
    box('Total Due:',.1,.234),box('$20.00',.45,.234),
    box('Due date:',.1,.34),box('Nov 12',.45,.34),
    box('Account:',.1,.4),box('****1234',.45,.4),
    box('Account:',.1,.434),box('****5678',.45,.434),
  ];
  const draft=parseBillText(visionBillText(observations).text);
  assert.equal(draft.amount,'');
  assert.equal(draft.due,'');
  assert.equal(draft.accountNumberLast4,'');
  assert.equal(visionBillText([null,box(' ',0,0),box('bad',NaN,0)]).text,'');
  assert.throws(()=>visionBillText(null),/could not read/);
  assert.throws(()=>visionBillText([box('a'.repeat(50001),.1,.1)]),/too much text/);
});

function adapter(overrides={}){
  const removed=[],recognized=[];
  return {removed,recognized,cacheDirectory:'file:///cache/',
    cameraPermission:async()=>({granted:true}),
    pick:async()=>({assets:[{uri:'file:///photos/real.jpg'}]}),
    normalize:async()=>({uri:'file:///cache/normalized.jpg'}),
    makeFolder:async()=>'file:///cache/Billiam-example/',
    readPDF:async()=>[{text:'Biller: City Utility\nLate fee: $14.00'},{uri:'file:///cache/Billiam-example/page-1.jpg'}],
    recognize:uri=>readVisionBillImage(uri,name=>{
      assert.equal(name,'PayPlaceBillOCR');
      return {recognize:async value=>{recognized.push(value);return fixture;}};
    }),
    remove:async uri=>removed.push(uri),...overrides};
}

test('camera-to-review path uses the Vision bridge and stores only reviewed fields',async()=>{
  const device=adapter();
  const text=await readBillPhoto('camera',device);
  const saved=reviewedScannedBill(parseBillText(text));
  for(const [key,value] of Object.entries(expected))assert.equal(saved[key],value);
  assert.doesNotMatch(JSON.stringify(saved),/1200-4490|real.jpg|normalized.jpg/);
  assert.deepEqual(device.recognized,['file:///cache/normalized.jpg']);
  assert.deepEqual(device.removed,['file:///cache/normalized.jpg']);
});

test('batch import preserves embedded PDF text and uses Vision for scanned pages and photos',async()=>{
  const device=adapter();
  const output=await processBillAssets([
    {uri:'file:///cache/example.pdf',name:'example.pdf'},
    {uri:'file:///photos/real.jpg',name:'example.jpg'},
  ],device);
  for(const result of output){
    for(const [key,value] of Object.entries(expected))assert.equal(result.draft[key],value);
  }
  assert.equal(output[0].draft.breakdown.currentCharges,'114.25');
  assert.equal(output[0].draft.breakdown.lateFees,'14.00');
  assert.deepEqual(device.recognized,['file:///cache/Billiam-example/page-1.jpg','file:///cache/normalized.jpg']);
  assert.deepEqual(device.removed.sort(),['file:///cache/Billiam-example/','file:///cache/example.pdf','file:///cache/normalized.jpg']);
  assert.doesNotMatch(JSON.stringify(output),/1200-4490|real.jpg|page-1.jpg/);
});

test('missing Vision module, empty observations and recognition failure do not save or retain images',async()=>{
  const old=adapter({recognize:uri=>readVisionBillImage(uri,()=>{throw Error('missing module');})});
  await assert.rejects(readBillPhoto('camera',old),/latest native PayPlace/);
  assert.deepEqual(old.removed,['file:///cache/normalized.jpg']);
  const empty=adapter({recognize:uri=>readVisionBillImage(uri,()=>({recognize:async()=>[]}))});
  await assert.rejects(readBillPhoto('library',empty),/could not read/);
  const failure=adapter({recognize:uri=>readVisionBillImage(uri,()=>({recognize:async()=>{throw Error('unreadable image');}}))});
  const [result]=await processBillAssets([{uri:'file:///cache/image.jpg'}],failure);
  assert.equal(result.draft,undefined);
  assert.match(result.error,/unreadable image/);
  assert.deepEqual(failure.removed.sort(),['file:///cache/image.jpg','file:///cache/normalized.jpg']);
});
