# TestFlight disposition · FAIL availability

**No upload occurred. This candidate is unavailable to install through TestFlight.** No build, group, tester, compliance answer or public link was created or changed in App Store Connect. No EAS submission, external beta review or App Store submission was started.

The live account-deletion incompatibility meets the requested pre-upload stop condition. See the [backend evidence](BACKEND_COMPATIBILITY.md). Fixing local packaging or authenticating to Apple does not correct it.

EAS build history showed a finished 1.0.0 build numbered 10. EAS history describes builds produced by EAS. It cannot establish the highest build Apple received from all upload paths or the audience for automatic distribution. Apple's API did not accept the available local key. The existing App Store Connect browser session required sign-in. Apple build processing, latest uploaded number, tester identity, group membership and automatic distribution have therefore not been certified here. No claim is made about availability of older TestFlight builds.

After the backend gate is resolved, inspect all App Store Connect builds and uploads, confirm that the selected build number is unused, and inspect every internal automatic-distribution group before uploading. An internal-only export prevents external distribution, but cannot by itself restrict the build to one internal tester. Stop if any automatic group contains another person. Use the exact verified file or EAS build ID, verify Apple processing and compliance, then confirm the owner’s access and that no external group received it. No compliance declaration was submitted in this phase.
