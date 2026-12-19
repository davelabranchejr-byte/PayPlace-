import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { daddyPorchRoute, streetBodyHeight, streetWalkerScale } from '../src/neighborhood-street-perspective.mjs';

test('a street walker grows toward the viewer and reverses the same size curve walking away', () => {
  const route = [[.45,.43],[.49,.57],[.52,.74],[.56,.9]];
  const nearer = streetWalkerScale(route,640,.7);
  assert.ok(nearer.scales.every((scale,index)=>!index || scale>nearer.scales[index-1]));
  const distant = streetWalkerScale([...route].reverse(),640,.7);
  assert.deepEqual(distant.scales,[...nearer.scales].reverse());
});
test('Daddy stands at human scale on his raised porch, while pets at the same depth stay smaller', () => {
  const doorHeight = (728-405)/1024;
  const doorScale = streetBodyHeight(...daddyPorchRoute.at(-1).slice(1));
  assert.ok(doorScale/doorHeight>0.75 && doorScale/doorHeight<0.89);
  assert.ok(daddyPorchRoute.at(-1)[0] >= 133/1536 && daddyPorchRoute.at(-1)[0] <= 245/1536);
  const daddy = streetWalkerScale(daddyPorchRoute,640,1);
  const dog = streetWalkerScale(daddyPorchRoute,640,.61);
  assert.ok(daddy.artworkHeight*1.05 > dog.artworkHeight);
  assert.ok(daddy.scales[0]>daddy.scales.at(-1));
});
