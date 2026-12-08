# Pause shopping or roll back

1. Verify Firebase staging aura-rehearsal-20261011, project number 1087494190017. In Firestore set releaseControl/channel310c5.enabled to false to block subsequent provider dispatch. In-flight work may finish. Leave counters intact.
2. To stop all AI, independently set releaseControl/ai.enabled to false. Preserve releaseControl/openAi10c4. Its remaining USD authorization is (2000000 − committedMicros) / 1000000.
3. Compare the [provider billing page](https://trychannel3.com/dashboard/usage) with the staging cap minus used. Failed and anonymous operations can make the two totals differ. Check outages, credentials and permission status before resuming. Do not replenish counters.
4. If needed, redeploy a previously verified isolated staging package with shopping disabled, limited to affected services. Preserve account deletion, schedules and user data. For binary rollback use the prior internal build if Apple still offers it. Never use the older production-connected IPA.
