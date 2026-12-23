import test from 'node:test';
import assert from 'node:assert/strict';
import { META_EVENTS, recentlyStartedTrial, canAttribute, eventName, TRIAL_MS } from '../src/meta-attribution.mjs';
test('explicit configuration, iOS, opt-in, and ATT are all required', () => {
 const yes = {configured:true, ios:true, optedIn:true, trackingStatus:'granted'};
 assert.equal(canAttribute(yes),true);
 for (const key of ['configured','ios','optedIn','trackingStatus']) {
  for (const value of [false,null,undefined,'denied']) assert.equal(canAttribute({...yes,[key]:value}),false);
 }
});
test('trial event requires genuine recent trial snapshot, not existing subscription',()=>{
 const now=Date.UTC(2026,11,23);
 assert.equal(recentlyStartedTrial('trial',now+TRIAL_MS,now),true);
 assert.equal(recentlyStartedTrial('trial',now+TRIAL_MS-600001,now),false);
 assert.equal(recentlyStartedTrial('paid',now+TRIAL_MS,now),false);
 assert.equal(recentlyStartedTrial('trial',undefined,now),false);
 assert.equal(recentlyStartedTrial('trial',now+TRIAL_MS+1,now),false);
});
test('event names allowlist excludes budget, purchase data, identifiers and arbitrary events',()=>{
 assert.deepEqual(Object.keys(META_EVENTS),['install','trial']);
 assert.equal(eventName('install'),'fb_mobile_activate_app');
 assert.equal(eventName('trial'),'StartTrial');
 for(const key of ['purchase','budget','email','__proto__','constructor']) assert.equal(eventName(key),null);
});

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { attributionConfig } = require('../scripts/meta-attribution-config.cjs');
test('build requires deliberate activation and valid config',()=>{
 assert.deepEqual(attributionConfig({PAYPLACE_META_APP_ID:'123456'}),{enabled:false});
 assert.throws(()=>attributionConfig({PAYPLACE_META_ATTRIBUTION:'enabled'}));
 assert.equal(attributionConfig({PAYPLACE_META_ATTRIBUTION:'enabled',PAYPLACE_META_APP_ID:'123456',PAYPLACE_META_CLIENT_TOKEN:'test_token_value_00000'}).enabled,true);
});
