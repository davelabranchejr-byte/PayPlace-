import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCents,validDate,summarizeFees,requestText,detectedFees,reminderDue,matchingCredits,mask,safeShareText,REQUEST_TEMPLATES} from '../src/fee-refunds.mjs';
const fees=[{id:'1',date:'2026-01-02',type:'Overdraft',cents:2500},{id:'2',date:'2026-02-02',type:'NSF',cents:1500},{id:'3',date:'2026-02-03',type:'Overdraft',cents:2500}];
test('mixed amounts, month totals, duplicate ids and date validation',()=>{const s=summarizeFees([...fees,fees[0]]);assert.equal(s.cents,6500);assert.equal(s.count,3);assert.equal(s.heaviest.month,'2026-02');assert.equal(s.heaviest.cents,4000);assert.equal(validDate('2026-02-30'),false);assert.equal(parseCents('25.01'),2501);assert.equal(parseCents('0'),null);});
test('request includes dates, exact totals and masked identifiers',()=>{const s=requestText({fees,bank:'Example',accountType:'checking',last4:'1234',hardship:'Account 123456789',route:'Letter'});assert.match(s,/\$65\.00/);assert.match(s,/2026-02-03/);assert.match(s,/ending in 1234/);assert.doesNotMatch(s,/123456789/);assert.match(mask('1234 5678 9012'),/\[redacted\]/);assert.doesNotMatch(s,/legal entitlement/);});
test('fee candidates reject demo, pending, transfers and reversals',()=>{const f={bankActivity:{source:'demo'},categorization:{transactions:[{id:'a',accountId:'x',merchant:'Overdraft fee',date:'2026-01-01',amountCents:2500},{id:'b',accountId:'x',merchant:'Overdraft fee',date:'2026-01-01',amountCents:2500,pending:true},{id:'c',accountId:'x',merchant:'Overdraft fee refund',date:'2026-01-01',amountCents:-2500}]}};assert.equal(detectedFees(f).length,0);assert.equal(detectedFees(f,true).length,1);assert.equal(matchingCredits({accountId:'x',sentDate:'2026-01-01'},f,true).length,1);});
test('follow ups are optional, 14 and 30 days and stop when resolved',()=>{const r={status:'Submitted',sentDate:'2026-01-01',reminders:true};assert.equal(reminderDue(r,'2026-01-14'),'');assert.equal(reminderDue(r,'2026-01-15'),14);assert.equal(reminderDue({...r,followed:[14]},'2026-01-31'),30);assert.equal(reminderDue({...r,status:'Fully refunded'},'2026-02-01'),'');});

test('sharing preserves dates and money while masking long identifiers',()=>{const s=safeShareText('2026-02-03 | $12500.00 | account 1234 5678 9012');assert.match(s,/2026-02-03/);assert.match(s,/\$12500\.00/);assert.doesNotMatch(s,/5678/);});

test('each situation has distinct neutral wording and keeps the exact selected fees',()=>{
 const expected={general:/courtesy refund/,overdraft:/alerts or settings/,late:/different due date/,service:/no-fee option/,atm:/in-network/,unexpected:/duplicated or applied in error/,hardship:/partial relief/};
 assert.equal(REQUEST_TEMPLATES.length,Object.keys(expected).length);
 const results=REQUEST_TEMPLATES.map(({id})=>{
   const result=requestText({fees,template:id,bank:'Example',accountType:'Checking',last4:'1234',route:'Email'});
   assert.match(result,expected[id]);
   assert.match(result,/2026-02-03 \| Overdraft \| \$25\.00/);
   assert.match(result,/3 fees = \$65\.00/);
   assert.doesNotMatch(result,/guaranteed|illegal|entitled|first time/i);
   return result;
 });
 assert.equal(new Set(results).size,REQUEST_TEMPLATES.length);
 assert.equal(requestText({fees,template:'no-such-template',route:'Email'}),requestText({fees,template:'general',route:'Email'}));
 assert.equal(requestText({fees:[],template:'atm',route:'Email'}),'');
});
test('delivery format is separate from the situation, and a single fee reads naturally',()=>{
 const input={fees:[fees[0]],template:'unexpected',last4:'1234',bank:'Example',name:'Pat',hardship:'See 555123456789'};
 const output=Object.fromEntries(['Secure message','Email','Letter','Call script'].map(route=>[route,requestText({...input,route})]));
 assert.match(output['Secure message'],/^Hello Example team,/);
 assert.doesNotMatch(output['Secure message'],/^Subject:/);
 assert.match(output.Email,/^Subject: Request to review an unexpected fee/);
 assert.match(output.Letter,/Re: Request to review an unexpected fee/);
 assert.match(output['Call script'],/reference number and an estimated review date/);
 for(const draft of Object.values(output)){
   assert.match(draft,/On 2026-01-02,/);
   assert.match(draft,/charged 1 fee, totaling \$25\.00/);
   assert.match(draft,/ending in 1234/);
   assert.match(draft,/\[redacted\]/);
   assert.doesNotMatch(draft,/555123456789/);
 }
});
