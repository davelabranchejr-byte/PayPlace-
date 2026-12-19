# Bundled video size candidate

Base: PayPlace 1.0.6 (94), commit `08369af62b36b98e1fbe66e19bffde0ab45858c2`.

Eight shipped MP4 files, including the New Year show: **64.41 MB before → 50.74 MB after** (13.68 MB saved, 21.2% of the video assets). These are decimal media bytes, not Apple’s eventual download or installed sizes.

| Replaced file | Source and final dimensions | FPS | Before | After | Mean frame SSIM | 5th percentile |
|---|---:|---:|---:|---:|---:|---:|
| westleys-modern-life-episode-1.mp4 | 512×910 | 30/1 | 20.70 MB | 18.77 MB | 0.9877 | 0.9813 |
| pawrats-money-trees.mp4 | 512×906 | 30/1 | 17.68 MB | 12.34 MB | 0.9854 | 0.9793 |
| daddy-episode-1.mp4 | 512×910 | 30/1 | 9.77 MB | 4.72 MB | 0.9933 | 0.9911 |
| chapo-purple-pans.mp4 | 1080×1920 | 30/1 | 5.52 MB | 4.16 MB | 0.9957 | 0.9918 |

The new files are still offline H.264 MP4. Dimensions, framing, frame rate, per-stream duration, frame count, color tags, and audio packets were verified against the originals. No source was upscaled or downscaled. Compared decoded frames for the whole clip, and visually reviewed paired frames at the lowest measured match and a later scene. Those checks catch compression changes but do not establish losslessness or native iPhone playback.

Other bundled videos, including the synced New Year fireworks, were left byte-for-byte unchanged. No poster, map art, feature, path, app setting, or release setting was changed. Before release, play all changed episodes on iPhone, verify seek/share, and compare the same Apple File Sizes device row again. This candidate has not been uploaded.
