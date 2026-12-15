# Personal staging item uploads

The original staging Storage rule read the membership, the account deletion job and the item deletion job. [Cloud Storage allows two Firestore documents per evaluation](https://firebase.google.com/docs/storage/security/rules-conditions#enhance_with_cloud_firestore). A failed initial JPEG upload also blocks the subsequent transparent PNG. The emulator accepts three reads, so the regression test checks the generated predicates as well as actual emulator requests.

## Release order

Keep the base production rules unchanged. Target only the personal staging project verified by the packaging script.

1. Release the updated staging `deleteAccountData` handler first. Verify that all traffic uses it and drain older requests. It closes item uploads in the same transaction that creates the account deletion job. The separate membership flag keeps deletion status accessible.
2. For each approved test member, use an administrator transaction that reads both `stagingMembers/{uid}` and `accountDeletionJobs/{uid}`. Set only `itemUploadsEnabled: true` on an existing enabled member with no deletion job. Never grant uploads when a job exists, including completed jobs. Use this check for future provisioning. Clients cannot write memberships.
3. Publish only the generated staging Storage rules. Missing upload permission denies creates. Confirm new JPEG and PNG uploads with a disposable member and verify that both account deletion and item deletion block subsequent uploads.
4. To roll back, restore the previous Storage rules before reverting the handler. Preserve all deletion jobs and closed upload permissions.

## Local verification

Use a fresh Firestore and Storage emulator session per case with project `demo-aura-staging-storage`, Firestore port 18513 and Storage port 19513. Supply `firestore.rules` and use the output of `node scripts/personal-staging/test-storage.cjs --print-rules` as the emulator Storage rules. Run `node scripts/personal-staging/test-storage.cjs` inside that session. For the production rule comparison, add `--production-rules` to both commands. Neither case connects to a real project.
