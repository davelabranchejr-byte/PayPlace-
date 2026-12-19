// Project the walker height from the ground point, using the painted street
// and doorways as reference rather than the viewport or scroll offset.
const groundSizes = [
  [0.39,0.057], [0.52,0.086], [0.65,0.132],
  [0.75,0.185], [0.86,0.239], [0.97,0.318],
];

export function streetBodyHeight(footY, calibratedHeight) {
  // A raised porch and stairs are close even though they sit higher in-frame.
  if (calibratedHeight != null) return calibratedHeight;
  if (footY <= groundSizes[0][0]) return groundSizes[0][1];
  for (let i = 1; i < groundSizes.length; i += 1) {
    const [y,height] = groundSizes[i];
    const [previousY,previousHeight] = groundSizes[i-1];
    if (footY <= y) return previousHeight + (height-previousHeight) * (footY-previousY) / (y-previousY);
  }
  return groundSizes.at(-1)[1];
}

export const daddyPorchRoute = [
  [.31,.94,.31], [.276,.86,.291], [.243,.809,.276],
  [.208,.76,.263], [.176,.728,.256], [.129,.701,.25],
];

export function streetWalkerScale(route, canvasHeight, relativeSize) {
  const heights = route.map(([,footY,calibration]) => canvasHeight * relativeSize * streetBodyHeight(footY,calibration));
  const artworkHeight = Math.max(28,...heights);
  return { artworkHeight, scales:heights.map(height=>height/artworkHeight) };
}
