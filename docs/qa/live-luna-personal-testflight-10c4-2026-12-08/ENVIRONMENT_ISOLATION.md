# Environment isolation

The staging project is `aura-rehearsal-20261011`, number `1087494190017`. The preflight matched the active cloud account, exact Firebase web app, project and project number before each administrative mutation. This project already had billing, a Firestore database, Storage and email authentication. Its initial Functions, Cloud Run and scheduler inventories were empty. No production users or production data were imported.

The mobile build requires the expected public staging configuration, Firebase-issued native plist, bucket, sender ID, authentication domain and web app ID. Firebase uses a separately named app. The persisted Auth store, MMKV data and account-scoped app caches use a staging namespace. Missing or mixed project inputs fail closed. The stage uses the SDK's us-central1 Functions instance and its project-derived streaming URL.

The cache-clearing rehearsal caught a real defect in the build process. Although the first JavaScript bundle contained the expected staging identifiers, it also contained cached production URLs. It was rejected before signing. The fresh Expo export used a private temporary directory with the cache reset outside CI. The final bundle check rejects the production project literal and private QA instrumentation. See [signing](SIGNING_AND_ARCHIVE.md) for the result on the actual artifact.

Production keeps its default Firebase app and model routing. The original dirty checkout and earlier archives were preserved. Signing out and switching environments must never delete the user's existing production closet.
