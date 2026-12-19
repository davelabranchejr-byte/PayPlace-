// One native flyby clock drives independent steps; no JS work per frame.
export const herd = Object.freeze([
  Object.freeze({ left: 31, top: 13, phase: 0.18, lift: 1.1 }),
  Object.freeze({ left: 54, top: 8, phase: 0.61, lift: 1.4 }),
  Object.freeze({ left: 77, top: 2, phase: 0.94, lift: 1.25, lead: true }),
]);
export const strideFrameWidth = 25;
export const strideFrameHeight = 20;
const frames = 6;
const cycles = 9;

export function reindeerPose(progress, phase) {
  const stride = ((progress * cycles + phase) % 1 + 1) % 1;
  return Math.min(frames - 1, Math.floor(stride * frames + 1e-10));
}

function posesFor(phase) {
  const inputRange = [0];
  const outputRange = [-reindeerPose(0, phase) * strideFrameWidth];
  for (let n = 1; n <= (cycles + 1) * frames; n += 1) {
    const at = (n / frames - phase) / cycles;
    if (at <= 0 || at >= 1) continue;
    inputRange.push(Math.max(inputRange.at(-1) + 1e-6, at - 0.00008), at);
    const frame = ((n % frames) + frames) % frames;
    outputRange.push(-((frame + frames - 1) % frames) * strideFrameWidth, -frame * strideFrameWidth);
  }
  inputRange.push(1);
  outputRange.push(-reindeerPose(1, phase) * strideFrameWidth);
  return { inputRange, outputRange };
}

function liftFor(phase, amplitude) {
  const inputRange = [0];
  const outputRange = [-Math.sin(phase * Math.PI * 2) * amplitude];
  for (let n = 0; n < (cycles + 1) * 8; n += 1) {
    const at = (n / 8 - phase) / cycles;
    if (at <= 0 || at >= 1) continue;
    inputRange.push(at);
    outputRange.push(-Math.sin(n / 8 * Math.PI * 2) * amplitude);
  }
  inputRange.push(1);
  outputRange.push(outputRange[0]);
  return { inputRange, outputRange };
}

export const reindeerMotion = Object.freeze(herd.map(deer => Object.freeze({
  ...deer, poses: posesFor(deer.phase), liftCurve: liftFor(deer.phase, deer.lift),
})));
