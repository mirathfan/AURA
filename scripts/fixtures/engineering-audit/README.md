# Offline engineering fixtures

These files reproduce provider transport behavior used in the December 6 Phase 9 audit. They are deterministic test specimens, not a fashion-quality oracle. They never authorize real provider traffic or permanent provider-image retention. The geometric images were created for local QA and may be retained as test fixtures.

Load `model-fixture.cjs` only in an isolated local Functions process with `FUNCTIONS_EMULATOR=true`, a `demo-*` GCLOUD_PROJECT, and a loopback FIRESTORE_EMULATOR_HOST. The fixture refuses other environments. It intercepts OpenAI/Channel3 fetch calls, records synthetic events, rejects other external fetch calls, and blocks provider HTTPS fallback. Keep the Functions secret file private and ignored; no real key is needed for the intercepted transport, but the implementation may require nonempty dummy values to enable its normal provider branch.

Set AURA_ENGINEERING_QA_DIR to a private writable evidence directory. The optional `fail-model` file there contains a controlled fault such as `{"status":503}` or `{"delayMs":65000}`; remove it to restore normal fixture responses. Images are read from this package's `images/` directory. Serve those images on loopback port 18088 for the native preview URLs. Use only synthetic accounts and emulator addresses in the client.

The audit originally ran equivalent private copies under `/tmp/aura-engineering-audit-2026-12-06/`. These checked-in copies add explicit local/demo startup assertions and portable image paths; their transport smoke check passed. They are not shipped app code. Do not inject them into a production build or a production Firebase process.

Reproduction sequence:

1. Make an isolated QA checkout and private emulator export/checkpoint. Keep its Firebase config pointed only at loopback demo emulators.
2. Build Functions with `npm --prefix functions run build`; configure the Functions worker to preload this model fixture via NODE_OPTIONS. Do not put the preload into the production package scripts.
3. Start local Auth/Firestore/Storage/Functions emulators and the loopback image server. Seed with `scripts/seed-engineering-emulator.cjs` using its required demo environment.
4. Run the bounded load, generation, race and failure scripts listed in the audit's REGRESSION.md. Open the Debug client with the QA emulator configuration for native observation.
5. Export evidence, stop the client/services, and restore the private pre-test export and simulator data. Never reuse a real user's account for these fixtures.
