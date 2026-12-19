import assert from 'node:assert/strict';
import { test } from 'node:test';
import { streetWeatherSurface } from '../src/neighborhood-street-weather.mjs';

test('reflective rain puddles take precedence, and snow accumulates on the street',()=>{
  assert.equal(streetWeatherSurface('rain', 2000, 1000), 'rain');
  assert.equal(streetWeatherSurface('snow', 2000, undefined), 'snow');
  assert.equal(streetWeatherSurface('clear', 2000, undefined), null);
});

test('settled snow lingers after precipitation and expires without an extra timer',()=>{
  const now = 30_000_000;
  const fourHours = 4*60*60*1000;
  assert.equal(streetWeatherSurface('cloudy', now, now-12000), 'snow-residue');
  assert.equal(streetWeatherSurface('clear', now, now-fourHours), 'snow-residue');
  assert.equal(streetWeatherSurface('clear', now, now-fourHours-1), null);
  assert.equal(streetWeatherSurface('clear', now, now+1), null);
});
