import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { laneMoon, laneWaterBands, laneWaterSparkles, laneWarmRipples, santaReflectionOpacity } from '../src/neighborhood-night-reflections.mjs';

test('reflection bands stay in the illustrated pool, not on bridge or street', () => {
  for (const [x,y,w,h] of laneWaterBands) {
    assert.ok(x >= 64 && x+w <= 73);
    assert.ok(y >= 36 && y+h <= 41);
  }
  for(const [x,y,w] of [...laneWaterSparkles,...laneWarmRipples]) {
    assert.ok(x >= 0 && x+w <= 100 && y >= 0 && y <= 100);
  }
  assert.ok(laneMoon[0] > 75);
});

test('sleigh reflection enters and fades with the existing sleigh progress', () => {
  assert.deepEqual(santaReflectionOpacity.inputRange,[0,.2,.73,1]);
  const [start, peak, hold, end] = santaReflectionOpacity.outputRange;
  assert.equal(start,0); assert.equal(end,0); assert.equal(peak,hold); assert.ok(peak < .5);
});

test('updated map mounts reflections only at night and uses a static reduced-motion sleigh', () => {
  const source=readFileSync(new URL('../src/LivingNeighborhood.js',import.meta.url),'utf8');
  assert.match(source,/mapOnly && dark && <>[\s\S]*street-night-moon[\s\S]*<StreetWaterReflection clearSky/);
  assert.match(source,/reflect && kind === 'santa' && <StreetWaterReflection \{\.\.\.\{ width, height, travel \}\}/);
  assert.match(source,/santaVisible && reduce && !raining && weatherKind !== 'snow' &&\s*<StreetWaterReflection \{\.\.\.\{width,height\}\} still/);
  const bytes=['lane-night-moon.png','lane-night-sky-and-lanterns.png'].reduce((total,file)=>total+statSync(new URL('../assets/characters/seasonal/'+file,import.meta.url)).size,0);
  assert.ok(bytes < 110000);
});
