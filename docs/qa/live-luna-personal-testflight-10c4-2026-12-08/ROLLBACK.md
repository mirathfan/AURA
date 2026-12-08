# Pause or roll back personal staging

1. In the authenticated Firebase Console, select **aura-rehearsal-20261011**. Match the project number **1087494190017** and the staging app in Project settings. Verify the signed-in administrator before changing a resource.
2. In Firestore, edit only the boolean field `enabled` in `releaseControl/ai` to `false`. To also close new budget reservations, set only `enabled` in `releaseControl/openAi10c4` to `false`. In-flight provider operations can still incur their reserved cost. Never delete these documents, change balances, or remove request records.
3. To suspend one tester, edit only their existing staging membership's `enabled` field. If a deletion is underway, allow its trusted worker to complete. Do not remove the personal account or its wardrobe.
4. Leave the durable deletion worker, its trigger and its recovery schedule running. Check the status of work already accepted. Restore an earlier verified staging package only after confirming its deletion contract and budget gate are compatible. Do not deploy a production package here.
5. For a faulty distributed build, open its exact internal TestFlight build and expire it if necessary. Do not change other tester groups, production services or an unrelated build. Verify access and processing again for its replacement.
6. To resume AI, first verify identity, consent, provider prices, ledger integrity and remaining authorization. Re-enable the existing guards. A new build, key or deployment does not create a new budget.

The original Phase 10C.3 signed archive remains private and production-connected. Never use it as a staging rollback.
