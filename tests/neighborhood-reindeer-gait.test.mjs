import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { reindeerMotion, reindeerPose, strideFrameWidth } from '../src/neighborhood-reindeer-gait.mjs';

test('three deer lead with separate poses, continuous native lift and ordered keyframes', () => {
  assert.deepEqual(reindeerMotion.map(({phase}) => reindeerPose(0, phase)), [1, 3, 5]);
  for (const deer of reindeerMotion) {
    for (const curve of [deer.poses,deer.liftCurve]) {
      assert.equal(curve.inputRange[0],0);
      assert.equal(curve.inputRange.at(-1),1);
      assert.equal(curve.inputRange.length,curve.outputRange.length);
      assert.ok(curve.inputRange.every((input,i) => !i || input > curve.inputRange[i-1]));
      assert.equal(curve.outputRange.at(-1),curve.outputRange[0]);
    }
    assert.deepEqual([...new Set(deer.poses.outputRange)].map(x => Math.abs(x) / strideFrameWidth).sort(),[0,1,2,3,4,5]);
  }
});
