import React, { useEffect } from 'react';
import { Image, View } from 'react-native';
import { streetWeatherSurface } from './neighborhood-street-weather.mjs';

// Match the illustrated street crop to the original panorama, rather than
// positioning ground-effects relative to the phone or to its scroll offset.
const STREET_ART_WIDTH = 1536;
const STREET_ART_HEIGHT = 1024;
const STREET_SURFACE = { x: 402, y: 665, w: 882, h: 359 };
const snowSource = require('../assets/characters/seasonal/street-settled-snow.png');
const rainSource = require('../assets/characters/seasonal/street-reflective-puddles.png');
let snowMemory;

export default function NeighborhoodStreetWeather({ kind, locality, timestamp, dark, width, height }) {
  const lastSnowAt = snowMemory?.locality === locality ? snowMemory?.lastSnowAt : undefined;
  const surface = streetWeatherSurface(kind, timestamp, lastSnowAt);
  useEffect(() => {
    if (kind === 'snow') snowMemory = { locality, lastSnowAt: timestamp };
    else if (kind === 'rain' || (snowMemory && snowMemory.locality !== locality)) snowMemory = undefined;
  }, [kind, locality, timestamp]);

  if (!surface || !width || !height) return null;
  const wet = surface === 'rain';
  const opacity = wet ? (dark ? .83 : .68) : (surface === 'snow-residue' ? (dark ? .53 : .66) : (dark ? .73 : .92));
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    testID={`neighborhood-street-surface-${surface}`}
    style={{position:'absolute', left: width * STREET_SURFACE.x / STREET_ART_WIDTH, top: height * STREET_SURFACE.y / STREET_ART_HEIGHT,
      width: width * STREET_SURFACE.w / STREET_ART_WIDTH, height: height * STREET_SURFACE.h / STREET_ART_HEIGHT}}>
    <Image accessible={false} source={wet ? rainSource : snowSource} fadeDuration={0}
      style={{width: '100%', height: '100%', opacity}} resizeMode="stretch" />
  </View>;
}
