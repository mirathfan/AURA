# Cumulative allowance · PASS

The [provider dashboard](https://trychannel3.com/dashboard/usage) moved from 13 to 25 used out of 1,000 monthly. The free balance fell from 987 to 975. All 1,000 bonus credits remained. The account showed a free plan and Add Payment Method. No purchase, payment setup or overage occurred.

| Operation | Requests | Reserved units |
|---|---:|---:|
| Text search | 7 | 7 |
| Catalog URL lookup | 2 | 2 |
| Image search | 3 | 3 |
| Anonymous UCP | 2 | 2 |
| Product detail | 2 | 0 |
| Total | 16 | 14 |

The dashboard delta was 12. Both anonymous operations count toward the conservative cap. QA used 14 of 15 units, leaving **86 of 100** across all users. The [catalog price schedule](https://channel3.ai/docs/pricing) treats details as free. The [anonymous tier](https://channel3.ai/docs/ucp/auth-and-rate-limiting) has separate limits.

Firestore transactions reserve before dispatch. Failures and uncertain results retain their reservations. The ledger survives deployments and calendar boundaries. Its January 1, 2027 00:00 UTC expiry stops access until pricing and balance are reverified. Never reset used or qaUsed. There is no automatic purchase mechanism in AURA. Other clients consuming this provider account are outside AURA’s control. See [rollback](ROLLBACK.md).
