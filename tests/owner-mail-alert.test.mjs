import test from 'node:test';
import assert from 'node:assert/strict';
import { nextOwnerMailAlert } from '../src/owner-mail-alert.mjs';

test('unverified, unavailable, and zero unread cannot trigger Billiam', () => {
  const start={count:0,serial:0,visible:false};
  assert.equal(nextOwnerMailAlert(start,false,3), start);
  for(const unread of [null,NaN,-4,2.5,'2']) assert.equal(nextOwnerMailAlert(start,true,unread), start);
  assert.deepEqual(nextOwnerMailAlert(start,true,0), start);
});
test('one delivery alert per positive rise in verified unread, never a replay from background', () => {
  const first=nextOwnerMailAlert({count:0,serial:0,visible:false},true,2);
  assert.deepEqual(first,{count:2,serial:1,visible:true});
  const dismissed={...first,visible:false};
  assert.equal(nextOwnerMailAlert(dismissed,false,0),dismissed);
  assert.equal(nextOwnerMailAlert(dismissed,true,null),dismissed);
  assert.equal(nextOwnerMailAlert(dismissed,true,2),dismissed);
  assert.deepEqual(nextOwnerMailAlert(dismissed,true,3),{count:3,serial:2,visible:true});
  const read=nextOwnerMailAlert(dismissed,true,0);
  assert.deepEqual(nextOwnerMailAlert(read,true,1),{count:1,serial:2,visible:true});
});
