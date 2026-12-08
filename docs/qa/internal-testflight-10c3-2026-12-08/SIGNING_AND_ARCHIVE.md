# Signed archive and export · PASS locally

A real App Store distribution archive and an internal-only IPA were created on this Mac. The exact application source was `086c999e0d50b1a2a3779ceed11fb2a0a47bb390`. No EAS build ID or Apple build record was created. The local run identifier is `phase10c3-2026-12-08`. **This artifact is withheld from upload** under the [backend compatibility gate](BACKEND_COMPATIBILITY.md).

| Artifact check | Result |
| --- | --- |
| Identity | AURA 1.0.0 (11), `com.kasat.aura`. Compiled with iPhoneOS 27.2, Xcode build 27B52, minimum iOS 17.0. |
| Archive tree SHA-256 | `d7da6cb656c144763385c453c719c8fe79c926632ea9a9cf5f8fef473819eec6`. Sorted relative filenames, NUL separator and each file’s binary SHA-256, over 152 files. |
| Exact exported IPA SHA-256 | `05742cd2a509005ad78158badb81ded1985c6a65b4c82dd9a9c5f7f41f037947`. Size 21,835,376 bytes. |
| Signature and profile | Archive and independently extracted IPA passed deep, strict code-signature verification. The existing Apple Distribution identity matches the embedded App Store profile, valid through 2027-05-12. App ID and Apple sign-in entitlement agree. Debugging disabled. No certificate was revoked or created. |
| JavaScript | Plain production export SHA-256 `42dd96e5a6762fd32f30988b82c1ae1a1964b066a0c4666c61f328c07867be3d`. The archive and IPA contain the same compiled Hermes bundle, SHA-256 `62d3b17062e001b44036cba3007565ebf9f0711b05280e2236434393c319ac06`. Both passed the eight-field configuration check. |
| Packaging | Production Firebase project, AURA and Google URL schemes, Apple sign-in, compiled app icon, 21 readable privacy manifests and 12 usage-description keys checked. The export is internal-only with automatic version management off. The app declares no nonexempt encryption. No compliance declaration was submitted to Apple. |
| Runtime and privacy | Release loads the bundle inside the app. Local emulator routing requires both a development build and an explicit flag. Neither a development client nor the private fixture bridge was bundled. AI polishing remains disabled and provider images remain preview-only under the current policy. |
| Credentials and other inputs | 148 IPA file entries inspected. No known fixture passwords, protected provider credentials, private-key signatures or prohibited input files found. 39 ordinary Expo dependency assets retain their original paths inside the generated assets directory. All 20 PNGs and 19 fonts were byte-matched to the verified export. Neither dependency source trees nor simulator data were packaged. |
| Device limitation | The signed app has no `aps-environment` entitlement. Remote push delivery is unavailable in this build. Local notifications and permission prompts are separate device tests. |

The [machine-readable receipt](evidence/archive.json) describes both signings. Initial candidates were preserved privately after the missing-configuration failure. This release used local signing with a temporary keychain and the existing profile. The IPA, archive, certificates, logs and environment files are excluded from Git. No hosted build credits were used.
