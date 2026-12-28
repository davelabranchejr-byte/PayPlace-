# Additional high-quality static artwork size pass

Dave approved applying the same high-quality WebP distribution technique after seeing the Calm Garden comparison. A separate side-by-side for Bobbie's budget studio and Billiam's mailbox was shared. The 38 images were visually screened as static illustrations without text-dense screenshots, map backgrounds, moving mascot and seasonal layers, reference or memorial portraits, or separate branding assets. Every original is retained in the preceding Git history and the lossless provenance manifest. This pass uses lossy WebP quality 96 (original full resolution and RGB mode retained), not pixel-identical compression.

All 38 passed the 32 dB PSNR floor without increasing quality or retaining originals (minimum 33.554 dB). Size 80,791,242 → 21,967,742 bytes, saving 58,823,500 bytes, 72.81%. No new network requests or removed functionality; no altered app paths. Inspect all screens on iPhone before App Store release. Actual Apple download size must be independently measured.

The new manifest records each baseline and shipped byte size/SHA-256, dimensions and objective quality metric; the prior lossless manifest remains unchanged as evidence of the original files.
