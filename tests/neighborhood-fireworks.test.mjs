import test from 'node:test';
import assert from 'node:assert/strict';
import { neighborhoodFireworksWindow, neighborhoodMidnight, scheduleNeighborhoodMidnight, scheduleNeighborhoodFilm, jubileeFilmOffsetSeconds, JUBILEE_FILM_LEAD_MS } from '../src/neighborhood-fireworks.mjs';

test('fireworks arms on New Year’s Eve at night and replays only before dawn on New Year’s Day', () => {
  for (const [month,day,hour,expected] of [[11,30,21,null],[11,31,12,null],[11,31,21,'midnight'],[0,1,0,'replay'],[0,1,7,'replay'],[0,1,8,null],[0,1,21,null],[0,2,0,null]]) {
    assert.equal(neighborhoodFireworksWindow(new Date(2026,month,day,hour)),expected);
  }
  assert.equal(neighborhoodMidnight(new Date(2026,11,31,23,59,55)),new Date(2027,0,1,0,0,0).getTime());
});
test('the local-midnight timer runs once at the boundary and never catches up long after it', () => {
  const target = new Date(2027,0,1,0,0,0).getTime();
  let now = target - 5000, callback, fired = [], delay, cancelled;
  const clock = {now:()=>now,schedule(fn,ms){callback=fn;delay=ms;return 'timer';},cancel(id){cancelled=id;}};
  const off = scheduleNeighborhoodMidnight(target, timestamp=>fired.push(timestamp),clock);
  assert.equal(delay,5000);
  assert.deepEqual(fired,[]);
  now = target;
  callback();
  assert.deepEqual(fired,[target]);
  off();
  assert.equal(cancelled,'timer');
  now = target - 1000;
  scheduleNeighborhoodMidnight(target, timestamp=>fired.push(timestamp),clock);
  now = target + 20000;
  callback();
  assert.deepEqual(fired,[target],'a wake after the midnight moment does not autoplay');
});

test('the full selected film starts fifteen seconds before midnight and catches up to real time',()=>{
  const target = new Date(2027,0,1,0,0,0).getTime();
  let now=target-16000, callback, delay, fired=[];
  const clock={now:()=>now,schedule(fn,ms){callback=fn;delay=ms;return 1;},cancel(){}};
  assert.equal(JUBILEE_FILM_LEAD_MS,15000);
  scheduleNeighborhoodFilm(target,t=>fired.push(t),clock);
  assert.equal(delay,1000);
  now=target-15000;callback();
  assert.deepEqual(fired,[target]);
  assert.equal(jubileeFilmOffsetSeconds(target,now),0);
  now=target-5000;
  scheduleNeighborhoodFilm(target,t=>fired.push(t),clock);
  assert.equal(delay,0);callback();
  assert.equal(jubileeFilmOffsetSeconds(target,now),10);
  assert.equal(jubileeFilmOffsetSeconds(target,target),15);
  assert.equal(jubileeFilmOffsetSeconds(null,now),0);
  now=target+20000;callback();
  assert.deepEqual(fired,[target,target]);
});
