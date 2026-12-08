# Staging account deletion · PASS

The deployed service requires the durable-deletion-v1 contract. A missing contract returned HTTP 400 with CLIENT_UPGRADE_REQUIRED. A different account could not request another user's deletion. An authorized retry returned the existing operation. The first acknowledgement means the request was accepted. Completion was checked independently.

The initial run exposed a missing collection-group index for wishlist subscriber ownership. After the staging index was deployed, the guarded scheduled recovery resumed the same job. The terminal tombstone said completed. Independent lookups verified the disposable email/password identity, profile, nested Firestore fixture and uploaded Storage object were gone. The application can request the current status while its session remains authorized.

Only email/password authentication is enabled on personal staging. Apple and Google identity providers were not configured or revoked. The production service retains its earlier incompatible legacy contract. Do not test deletion against production or with the personal wardrobe.

## Final cleanup

All three disposable staging identities and their temporary memberships were independently removed. The two deletion tombstones and cumulative spending ledger remain. Personal staging authentication, its membership, the verified backend and the automatic cutoff remain enabled. The isolated simulator and temporary local emulators were stopped, and signing setup was restored.
