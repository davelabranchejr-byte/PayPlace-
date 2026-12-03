#!/usr/bin/env bash
set -euo pipefail

plist=${1:?Usage: verify-ios27-build.sh /path/to/PayPlace.app/Info.plist}
plistbuddy=${PLISTBUDDY:-/usr/libexec/PlistBuddy}
sdk=$("$plistbuddy" -c 'Print :DTSDKName' "$plist")
minimum=$("$plistbuddy" -c 'Print :MinimumOSVersion' "$plist")

if [[ ! "$sdk" =~ ^iphoneos([0-9]+)([.][0-9]+)*$ ]] || (( 10#${BASH_REMATCH[1]} < 27 )); then
  echo "::error::Expected a device build with iOS SDK 27 or later; found $sdk."
  exit 1
fi

if [[ ! "$minimum" =~ ^([0-9]+)([.][0-9]+)*$ ]] || (( 10#${BASH_REMATCH[1]} < 15 )); then
  echo "::error::Apple requires an iOS deployment target of 15 or later; found $minimum."
  exit 1
fi

echo "Verified iOS release: SDK $sdk, minimum iOS $minimum."
