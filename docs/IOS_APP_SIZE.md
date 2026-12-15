# iOS bundle size: lossless first pass

Only PNG compressed pixel data was changed. Every changed image was decoded before and after and checked for identical dimensions, mode and sample bytes. All non-IDAT chunks (including transparency and color metadata) are kept byte-for-byte. The optimizer skips palettes, animated PNGs, and any candidate that would change the PNG header or grow the file. Atomic replacement preserves the source checkout. No files or features are removed, and storage, preferences, onboarding, offline media and video playback code are unchanged.

To reproduce from the project root (Python 3 with Pillow installed):
```sh
python scripts/optimize-png-lossless.py
npm test
CI=1 EXPO_NO_TELEMETRY=1 npx expo export --platform ios --output-dir /tmp/payplace-size-check --max-workers 2
```

Expo export is a like-for-like bundled-content check, not a device-specific App Store estimate. For the next release, separately compare the native signed archive and App Store Connect's device-specific size; smoke-test offline artwork and media and open an existing budget after an upgrade. Do not replace a release already in review just for this optimization.

Measured on source from the illustrated onboarding update:
- Before: **605,429,747 bytes** across the iOS Expo export.
- After: **593,651,236 bytes** (11,778,511 bytes, or 1.95%, smaller).
- Both exports contain 477 unique assets: 342 PNG, 108 JPG, 19 TTF, seven MP4, one JPEG. Artwork counts, media formats, and offline support are preserved. Branding is byte-for-byte unchanged.
