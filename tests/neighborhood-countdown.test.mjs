import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleNeighborhoodCountdown,TATE_COUNTDOWN_MS} from '../src/neighborhood-fireworks.mjs';
function clock(now){
 let timers=[],called=[],current=now;
 return {now:()=>current,schedule:(run,delay)=>{timers.push({run,delay});return timers.length-1},
 cancel:index=>{timers[index].cancelled=true},timers,called,advance:ms=>{current+=ms}};
}
test('Tate starts ten seconds before midnight and joins correctly if opened late',()=>{
 let c=clock(0);const target=60000;
 scheduleNeighborhoodCountdown(target,v=>c.called.push(v),c);
 assert.equal(c.timers[0].delay,target-TATE_COUNTDOWN_MS);
 c.advance(50000);c.timers[0].run();assert.deepEqual(c.called,[target]);
 c=clock(55000);scheduleNeighborhoodCountdown(target,v=>c.called.push(v),c);
 assert.equal(c.timers[0].delay,0);c.timers[0].run();assert.deepEqual(c.called,[target]);
});
test('countdown does not start if missed or when cancelled',()=>{
 let c=clock(60001);scheduleNeighborhoodCountdown(60000,v=>c.called.push(v),c);
 assert.equal(c.timers.length,0);
 c=clock(0);const cancel=scheduleNeighborhoodCountdown(60000,v=>c.called.push(v),c);
 cancel();assert.equal(c.timers[0].cancelled,true);
 c.advance(76000);c.timers[0].run();assert.deepEqual(c.called,[]);
});
