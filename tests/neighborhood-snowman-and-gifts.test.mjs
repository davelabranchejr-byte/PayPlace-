import test from 'node:test';
import assert from 'node:assert/strict';
import { daytimeCameoChance, SMORES_COOLDOWN_MS } from '../src/neighborhood-street-cameos.mjs';
const input={month:11,day:21,hour:12,night:false,dry:true,snowy:false,now:100000,lastOpportunity:-Infinity,roll:.01,delayRoll:0,choiceRoll:.02};
test('Christmas daytime can show the group snowman and presents even on a clear day',()=>{
  assert.deepEqual(daytimeCameoChance(input),{at:input.now,kind:'snowmanBuild',delayMs:6000});
  assert.equal(daytimeCameoChance({...input,snowy:true}).kind,'snowmanBuild');
});
test('night, rain, and post-Christmas never select the gift scene',()=>{
  for(const changes of [{night:true},{dry:false},{day:26},{month:0}]) {
    assert.notEqual(daytimeCameoChance({...input,...changes})?.kind,'snowmanBuild');
  }
});
test('existing cameos retain the daytime slot and the opportunity cooldown',()=>{
  assert.equal(daytimeCameoChance({...input,choiceRoll:.9}).kind,'santaPortraits');
  assert.equal(daytimeCameoChance({...input,month:0,snowy:true}).kind,'frosty');
  assert.equal(daytimeCameoChance({...input,lastOpportunity:input.now-SMORES_COOLDOWN_MS+1}),null);
  assert.equal(daytimeCameoChance({...input,roll:.95}).delayMs,null);
});
