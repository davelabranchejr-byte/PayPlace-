# Billiam’s bill scanner

Based on the Build 49 source, this adds an inline scanner card after Tate’s manual-add action and before Westley’s existing sample-bill review. Westley’s current entry still uses sample data; it is not relabeled as a live bank import.

The card uses `billiam-bill-scanner.png`, showing the approved envelope character posing while Daddy photographs him. `FittedArtwork` measures the full-width, 128-point image frame and supplies both native image dimensions with `contain`. Copy sits below the image, wraps naturally, and is not overlaid or vertically clipped. Camera/selection/review actions have 48-point minimum heights.

On native devices, Expo Image Picker captures or selects one image. Image Manipulator normalizes orientation/format to JPEG and bounds the longest side to 2,000 pixels. PayPlace 1.0.8 and later iPhone builds use Apple Vision to read text locally. Android and earlier iOS builds use ML Kit. The new iOS recognizer prioritizes accurate English text recognition, without dictionary autocorrection of identifier strings. The parser conservatively suggests a vendor, labeled amount due, full US/ISO date and explicitly labeled or masked account last four digits. The next candidate also recognizes utility statement account/customer-ID pairs, pre-deadline charges with a full date and cutoff time, current service charges, penalties, previous balance and payments received. Previous balance is not inferred to be past due; only the reviewed total governs the budget. The raw statement and all full identifiers remain transient. Ambiguous/missing values remain empty. No photo or full OCR text is persisted or uploaded by PayPlace. Owned temporary cache copies are removed in a finally block; original photo-library files are untouched.

Customers must review and explicitly add the bill. Invalid amounts/dates block saving. Matching name, amount and due date require a separate-bill confirmation. Canceling, a stale asynchronous result, permission denial and repeated save taps do not add bills. Web displays an honest native-only explanation; it does not simulate OCR.

## Native dependencies

This requires a new iOS/Android binary, not an OTA update or Expo Go. Camera permission is requested only for capture; microphone permission is disabled. The iOS deployment floor remains 15.5. The local PayPlaceBillOCR module uses Vision and ImageIO from the OS, and autolinking excludes both Google ML Kit modules on iOS only. On Android, text recognition 5.0.1 pins an old core with unrelated test dependencies; the npm override selects core 5.0.0, whose iOS and Android source trees match core 3.1.0 byte-for-byte and whose package targets Expo SDK 54. Expo Image is explicitly pinned to the SDK 54-compatible version instead of allowing the core’s wildcard peer to pull SDK 58.

## Validation and release gate

Automated checks cover extraction, ambiguous/invalid values, whitelist-only persistence, duplicate detection, permission denial, cancellation, cleanup on success/failure, original-image preservation, editable review, repeated-save protection, requested entry order, and contained image dimensions across phone widths. Run `npm run check`, `npm test`, and the all-platform Expo export. Expo introspection verifies camera/photo messages and absence of a microphone message; Apple autolinking must include PayPlaceBillOCR and PayPlaceBillDocuments, with neither RNMLKitCore nor RNMLKitTextRecognition; Android links both ML Kit modules and PayPlaceBillDocuments. The release workflow checks the iOS Podfile.lock and the signed IPA for unexpected ML Kit resources.

Before distribution, update hosted privacy information and App Store disclosures to distinguish the new Apple Vision iOS candidate from existing ML Kit builds; preserve Android and older-build ML Kit operational metrics disclosures. Do not remove other SDK disclosures. A physical-device native build is still required to validate actual camera permissions, photo orientation, OCR accuracy, accessibility text sizes, and an end-to-end saved bill. Linux bundling and component tests do not establish iOS native compilation or camera operation. This change does not itself submit a TestFlight release.

## Apple Vision device acceptance checklist (not yet run)

Use synthetic bills only. Compare the same printed bills, screenshots and image-only PDFs on Build 98 (ML Kit) and the next signed iPhone candidate. Use airplane mode and include:

- An upright camera photo, rotated camera photo and imported screenshot of the same utility statement. Check bill name, total amount due, full due date and leading-zero last four.
- Small print, glare, low contrast, skew, multilingual vendor names, split labels/values, and two-column layouts. Confirm unclear fields stay blank or can be corrected; no account number other than last four is saved.
- Digital PDF and mixed text/image PDF (including rotated pages), batch success and per-file failure; verify PDF text remains intact.
- Camera permission denial, cancel, repeated taps, return from background, manual entry and review/save; verify neither crashes nor freezes and no original photos are removed.
- Compare actual iPhone import times and field-level accuracy on the same fixtures. A material regression in correct fields, incorrect suggestions or unreadable rate blocks public release. Collect exact signed archive and Apple device-specific download/installed sizes separately.

The synthetic JS tests only exercise layout transformation and review/import paths from simulated Vision observations, not Apple's recognition accuracy. Linux does not compile Vision or run the native camera. If paired tests show regression, keep Build 98 scanner behavior instead of releasing an unverified replacement.
