const SNOW_RESIDUE_MS = 4 * 60 * 60 * 1000;

// Session-only: leaving the map does not melt the street, but a cold start does
// not infer snowfall history or persist an additional per-location record.
export function streetWeatherSurface(kind, timestamp, lastSnowAt) {
  if (kind === 'rain') return 'rain';
  if (kind === 'snow') return 'snow';
  const elapsed = timestamp - lastSnowAt;
  if (Number.isFinite(lastSnowAt) && elapsed >= 0 && elapsed <= SNOW_RESIDUE_MS) return 'snow-residue';
  return null;
}
