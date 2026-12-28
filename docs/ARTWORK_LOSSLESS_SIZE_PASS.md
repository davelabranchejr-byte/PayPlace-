# Static artwork and icon font size pass

Based on Build 98 and the local removal of seven Facebook ad episodes.

- 132 static PNG files referenced in the baseline iOS Metro export were converted to lossless WebP.
- Every converted image was decoded to RGBA and compared byte-for-byte with the source, with unchanged dimensions. Original and output SHA-256 values are in ARTWORK_LOSSLESS_MANIFEST.json. Only unprofiled, non-animated RGB/RGBA originals and files at least 1,024 bytes smaller than the optimized PNG comparison were included.
- Measured file bytes: 287,467,825 original PNG, 275,821,835 optimized PNG comparison, 219,731,276 WebP; difference vs optimized PNG 56,090,559 bytes. This is not an Apple download estimate.
- Keep the original branding, printable calendar images (PNG MIME), moving map layers, seasonal overlays, weather textures and smaller marginal-savings artwork in their existing formats. The original 80 Calm Garden WebP scenes and New Year fireworks are unchanged.
- Use the same Ionicons font via its direct module import; no visual icon changes. Expo SDK 54's Android template enables static WebP, and React Native 0.81 documents support for bundled static WebP on iOS. Native device playback/rendering is a release gate, not established by Metro export.
- No new network requests, downloadable image packs, permissions, billing changes, or new tracking.

Before any release, compare the same iPhone model in Apple App Store Connect, open the map and finance screens in TestFlight with the phone offline, verify static WebP decoding including transparency/crops, and test the printable calendar and fireworks. Do not remove the source art from repository history.
