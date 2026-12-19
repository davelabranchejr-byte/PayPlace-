import test from 'node:test';
import assert from 'node:assert/strict';
import { smoresChance, SMORES_COOLDOWN_MS, SMORES_DISPLAY_MS } from '../src/neighborhood-street-cameos.mjs';
const options={hour:20,dry:true,night:true,now:12300000,lastOpportunity:-Infinity,roll:.08,delayRoll:.5};
test('s’mores is only an occasional dry evening cameo after a short randomized delay',()=>{
  assert.deepEqual(smoresChance(options),{at:options.now,delayMs:14500});
  assert.deepEqual(smoresChance({...options,roll:.15}),{at:options.now,delayMs:null});
  for(const delta of [{hour:18},{hour:23},{dry:false},{night:false}])
    assert.equal(smoresChance({...options,...delta}),null);
  assert.ok(SMORES_DISPLAY_MS < 10000);
});
test('an opportunity, including a miss, cannot be rerolled until the cooldown ends',()=>{
  assert.equal(smoresChance({...options,lastOpportunity: options.now - SMORES_COOLDOWN_MS + 1}),null);
  assert.notEqual(smoresChance({...options,lastOpportunity: options.now - SMORES_COOLDOWN_MS}),null);
});

test('Santa portrait line is a dry daytime Christmas cameo and does not coincide with Rudolph at night',async()=>{
  const { santaPortraitChance, SANTA_PORTRAITS_DISPLAY_MS } = await import('../src/neighborhood-street-cameos.mjs');
  const config={...options,month:11,day:18,hour:13,night:false};
  assert.deepEqual(santaPortraitChance(config),{at:options.now,delayMs:12500});
  assert.ok(SANTA_PORTRAITS_DISPLAY_MS<10000);
  assert.notEqual(santaPortraitChance({...config,day:25}),null);
  for(const delta of [{month:10},{day:17},{day:26},{hour:9},{hour:17},{night:true},{dry:false},
    {lastOpportunity:options.now-1000}]) assert.equal(santaPortraitChance({...config,...delta}),null);
});

test('Frosty can only come alive during a snowy winter day, with the same cooldown',async()=>{
  const { frostyChance } = await import('../src/neighborhood-street-cameos.mjs');
  const config={...options,month:0,hour:13,night:false,snowy:true};
  assert.deepEqual(frostyChance(config),{at:options.now,delayMs:13500});
  for(const delta of [{month:3},{hour:8},{hour:17},{night:true},{snowy:false},
    {lastOpportunity:options.now-1000}]) assert.equal(frostyChance({...config,...delta}),null);
});

test('holiday caroling shares exactly one evening roll and cooldown with s’mores',async()=>{
  const { eveningCameoChance } = await import('../src/neighborhood-street-cameos.mjs');
  const holiday={...options,month:11,day:21,choiceRoll:.8};
  assert.deepEqual(eveningCameoChance(holiday),{at:options.now,delayMs:14500,kind:'caroling'});
  assert.equal(eveningCameoChance({...holiday,choiceRoll:.2}).kind,'smores');
  assert.equal(eveningCameoChance({...holiday,hour:18,choiceRoll:.2}).kind,'caroling');
  assert.equal(eveningCameoChance({...holiday,hour:22}).kind,'smores');
  assert.equal(eveningCameoChance({...holiday,day:26}).kind,'smores');
  assert.equal(eveningCameoChance({...holiday,roll:.25}).delayMs,null);
  assert.equal(eveningCameoChance({...holiday,dry:false}),null);
  assert.equal(eveningCameoChance({...holiday,lastOpportunity:options.now-1}),null);
});
