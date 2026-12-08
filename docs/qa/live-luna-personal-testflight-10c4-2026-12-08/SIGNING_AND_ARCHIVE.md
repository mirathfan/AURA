# Device archive · PASS

AURA 1.0.0 (11) was built locally for iPhoneOS 27.2, with Xcode build 27B52 and minimum iOS 17.0. Its bundle ID is `com.kasat.aura`. Apple listed 10 as the highest existing build before submission. The old production-connected local build 11 was never submitted. The new export uses manual build numbering and TestFlight Internal Only distribution.

| Identity check | Verified value |
|---|---|
| Source commit | `30fa6c5fe366eeb772cd301fda43617d5bac2e18` |
| New IPA SHA-256 | `e594124c83ea1ac87d12f11d375dc5d0a07512a266dfd9caf937a680fb2992d8` |
| Export size | 21,921,031 bytes |
| Embedded Release bundle SHA-256 | `2f022427129c30a0c61c3c5db2d4a688dc4d339cfc9eb3b4ad67a2acf1c84522` |
| Signature and profile | Apple Distribution, matching App ID and certificate, profile expires May 12, 2027 |
| Target environment | Seven public staging configuration fields validated against Firebase, matching iOS plist, staging-based Functions and Storage |
| Contents | 152 entries scanned, 39 Expo dependency images/fonts verified, compiled app icon and 23 privacy manifests |
| Capabilities | AURA URL scheme, camera/photo descriptions, no Google scheme and no remote push entitlement |
| Runtime | Embedded assets, no Metro requirement, no development client, simulator transport or debug authentication bypass |

The first candidate bundle was rejected locally after the scan found stale production URLs. A fresh export removed them. Production identifiers, protected credentials, private QA code and forbidden paths were absent in the signed IPA. The encryption declaration was checked against the existing application configuration. Build 11 was not recompiled after this source revision. Later fixes run on staging. The cost-per-wear phrase also changed in shared source after archiving. The deployed agent and conversation endpoints handle that phrase for build 11, while its bundled local phrase matcher remains the archived version. Signing material, IPA, dSYM, and raw verification records remain outside Git.
