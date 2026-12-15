#!/bin/bash
# Install a standalone Debug app alongside TestFlight. Run Metro separately.
set -euo pipefail
cd "$(dirname "$0")/.."
device="${1:-${AURA_IOS_DEVICE:-}}"
if [[ -z "$device" ]]; then
  echo 'Pass the iPhone UDID from xcrun devicectl list devices to npm run ios:device -- <UDID>' >&2
  exit 2
fi
derived="${AURA_DERIVED_DATA:-$HOME/Library/Developer/Xcode/DerivedData/AURA-Device}"
mkdir -p "$derived"
plist="$derived/AURA-Dev.plist"
cp ios/AURA/Info.plist "$plist"
plutil -replace CFBundleDisplayName -string "AURA Dev" "$plist"
plutil -replace NSLocalNetworkUsageDescription -string "Connect to your Mac to load and refresh AURA during development." "$plist"
plutil -replace CFBundleURLTypes -json '[{"CFBundleURLSchemes":["aura-dev"]}]' "$plist"
xcodebuild -workspace ios/AURA.xcworkspace -scheme AURA -configuration Debug \
  -destination "id=$device" -derivedDataPath "$derived" \
  AURA_DEBUG_SUFFIX=.dev AURA_DEBUG_PLIST="$plist" \
  COMPILER_INDEX_STORE_ENABLE=NO -allowProvisioningUpdates -allowProvisioningDeviceRegistration build
app="$derived/Build/Products/Debug-iphoneos/AURA.app"
bundle="$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")"
[[ "$bundle" == com.kasat.aura.dev ]] || { echo 'Unexpected bundle identifier, stopping before install.' >&2; exit 1; }
xcrun devicectl device install app --device "$device" "$app"
xcrun devicectl device process launch --device "$device" "$bundle"
