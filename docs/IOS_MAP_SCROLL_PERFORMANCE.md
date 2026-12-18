# Neighborhood map scroll performance

Follow-up to signed-build-92 source (7151c9c833fc59bac34016bef733c9f60e5fd38b), not part of the already queued 92. Keep app artwork, offline access, navigation, landmarks, existing animations, accessibility controls and lossless compression unchanged.

The full-screen map has no pan arrows; native scroll no longer sends JS position updates merely to redraw the scene. The compact map keeps its offset in a ref and updates React only when the enabled state of a pan arrow changes. Arrow presses still use the latest clamped position. Initial focus, including the unread lighthouse focus, is unchanged.

Paired React test harness, exact 92 as baseline: 40 interior swipe samples on the primary map previously caused 40 JS callbacks and 40 React commits. The candidate caused zero scroll JS callbacks and zero React commits from the same samples. For the compact map the interior series previously caused 39 commits and now causes zero; the arrows still enable at the correct edges. This is an observed reduction in work, not a claim about iPhone frames per second, startup times, battery, or whole-phone lag.

On-device follow-up: compare the exact build pair on the same iPhone, same Reduce Motion setting and same time-of-day art; exit and reopen the map, swipe both directions and open Annie, Billiam and the lighthouse, then rotate and repeat. Verify saved budget stays in place and test offline; collect rendering measurements if the map remains slow. No data reset, offload or deletion required to test.
