# PayPlace artwork distribution policy

Owner-approved standing rule, December 28, 2026:

- Optimize distributable artwork before adding it to a build. Retain original master art separately from the distribution copy; never overwrite the master. Source history or an explicitly backed-up master archive must retain a lossless original.
- Use high-quality WebP at the original dimensions, typically quality 96 (use 98–100 on text-heavy or panorama detail), method 6. Never downscale an approved illustration merely to meet a size target.
- Preserve alpha exactly for translucent artwork; preserve color profiles and intended orientation. Keep official branding, print assets, technical masks, sprites, and artwork requiring exact pixels lossless. If the optimization doesn't produce a meaningful saving, retains less detail, changes transparency or readable lettering, or has an unsupported rendering path, keep the existing art.
- For a new batch, compare decoded source and distribution dimensions, mode, alpha, and RGB quality, and visually compare representative art at the app's displayed size and zoom. Record a per-file manifest with master/shipped SHA-256 and bytes, quality and dimensions.
- Confirm actual runtime assets rather than shrinking unreferenced source masters. Verify all asset references resolve, same screen interactions & offline availability remain, all regression tests pass, and compare local production export byte totals. For a new Apple release, verify device-specific App Store/TestFlight download and installed size separately and smoke-test visual appearance and key flows before release.

The owner approved the sample comparisons before including the current lighter copies. Additional approved distribution assets are tracked in the project quality manifests.

The normal source check now reviews literal bundled artwork references over 1 MB. A new or changed asset of that size must pass a quality-aware optimization pass or have a documented, hash-specific exception in ARTWORK_SIZE_EXCEPTIONS.json. The threshold triggers review rather than requiring quality loss. Update the manifest only after reviewing the actual asset.

When high-quality WebP fails a conservative detail threshold for opaque, heavily saturated panoramic artwork, a reviewed quality-96 4:4:4 JPEG may be the more faithful distribution format (no reduced color resolution). Ten such original-resolution scenes were visually compared including the neighborhood map with a 1:1 crop, measured at PSNR above 39 dB, and saved 11.2 MB. Preserve the original WebP masters and layout coordinates. Never use JPEG for transparent or pixel-exact technical images.
