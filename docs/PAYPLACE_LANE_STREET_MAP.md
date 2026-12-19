# PayPlace Lane street map candidate

Base: iOS 1.0.5 (93), commit d1c3b0e94849d71909facfbb717108082639745e.
The Home neighborhood replaces its numbered panorama and visible key with Dave’s
approved 1536 × 1024 JPEG. The image is included byte-for-byte and remains offline.
The compact map retains its original render path. The original compact art stays
bundled; the new source JPEG is 770,811 bytes, not a measured iOS download delta.

The same eleven routes open from physical landmarks via accessible 44-point touch
targets. Home still pans horizontally in native ScrollView without per-frame JS
callbacks. Cast cards and direct menu access remain. Existing weather and seasonal
effects remain; the street illustration uses a night tint with native-animation stars in clear skies, steady lanterns, and softly twinkling cabaret bulbs rather than a second
large background. No joystick, 3-D code, subscriptions, payments, or release
settings were added to the app. The separate private joystick demo is independent.

Before release, check landscape and portrait on a physical iPhone: opening view
centers Annie and Billiam, a lighthouse message brings the lighthouse into view,
each landmark opens the intended destination, panning remains smooth, and
VoiceOver announces the named destinations. Check Reduce Motion and seasonal
effects on the new artwork. This change has not been uploaded to TestFlight.

## Short, optional map surprises

Visits are rare and cooldown-limited, not on repeat. Annie’s s’mores appears on
dry evenings, Santa’s portrait line on clear or cloudy daytime visits December
18–25, and a Frosty hat tip on snowy winter days. On a snowy day Frosty gets the
square rather than competing with Santa. Rudolph’s night flight remains separate.
The cameos do not consume touches; they stop when Home is covered or the app
is inactive. Reduce Motion shows a still Frosty pose instead of a pose change.

The carolers share that same evening chance with the s’mores scene. They appear
only on dry Christmas evenings (December 18–25, before 9 p.m. local), with no
automatic audio. At most one evening scene is chosen per opportunity.

## Midnight on PayPlace Lane

New Year décor replaces Christmas December 26 through January 2. With the
illustrated Home map open and active when the local clock strikes midnight,
Tate’s sock-filled basket drops from the existing pulley, then the approved
21-second New Year fireworks film opens in a separate show card (it uses the
original cinematic panorama, not the new map art). Its footage includes the
lighthouse, banner, neighbors and finale. The original synced jingle is muted
unless the visitor enables music. The show can be replayed before dawn January
1, does not start in the background, and respects Quiet Mode and Reduce Motion.
Before shipping, exercise the local midnight transition, video playback and
sound toggle in TestFlight on a real iPhone. No release settings were changed.

## Build 94 iPhone feedback

Physical art locations, not numbered markers, define the Home touch areas.
Daddy opens from the yellow front door or his mailbox, the boutique from its
door or sign, and Calm Garden from its gate or wooden sign. Separate hits still
reach the same underlying app destination. VoiceOver sees one control per place.
On Christmas days the street no longer has standalone garland in the road:
small multicolored strands follow Annie's oak branches, and an evergreen wreath
with a red bow hangs on the red door. The overlays never intercept touches.
The next candidate also carries forward the verified smaller bundled video files.
