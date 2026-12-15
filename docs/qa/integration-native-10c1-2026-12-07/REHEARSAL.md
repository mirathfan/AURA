# Model, backend and security

## Internal model

The isolated profile requires the emulator, the matching demo project and the server-side Luna opt-in. The resulting Responses request selects `gpt-6-luna`, low reasoning, default service tier and `store=false`. It uses the existing `aura_outfit_recommendations` structured schema, ownership and compatibility validation, and the same repair contract. Removing the opt-in leaves the production default at `gpt-5.4-mini`. No production settings were changed.

The offline preflight accepted 12 frozen request bodies plus the project and transport gates. A second run verified all 21 body hashes and sizes referenced by 28 historical conversation turns. Both exhibition responses that historically prompted repair now pass the structured validators on their first fixture attempt. [Before and after](evidence/recordings.json). These are archived model responses. Replaying them under the new request configuration does not measure new Luna output quality.

The native generator received an explicitly injected loopback fixture client. It rejected mismatched model, schema, reasoning, tier or storage settings. The provider fixture server has no forwarding path. The ordinary internal SDK transport fails closed. The isolated worker used dummy local values, and the original model budgets and QA files were preserved. Additional provider spend was **$0**. No production calls, overages, cloud deployments or invitations were authorized or made.

## Standalone package

The package contains 285 hashed files. Its seven shopping dependencies include the recommendation scorer, visual normalization and the shared type and taxonomy files. All match the checkout. The package built with only its Functions dependencies installed and no mobile installation or parent project dependencies. All 204 emitted JavaScript files matched the integrated checkout byte for byte. The stock emulator worker exercised a package with the same files and compiled output. [Manifest comparison](evidence/backend.json).

The packaged index file is byte-identical to source, with 13 indexes and ten field overrides. The manifest and empty project mapping authorize no deployment. No CLI account files, local provider secrets or production environment configuration were packaged. The checked-in production-source defaults remain in compiled code.

## Authorization and interrupted work

Nine suites checked 178 rules and lifecycle expectations against local Auth, Firestore and Storage. They cover ownership, consent, media writes, deletion, ingestion races, index recovery and chat-session isolation. Two more suites invoked the isolated packaged worker and checked 76 wishlist and financial cases, including authenticated, unauthenticated and foreign-account requests. All eleven suites passed. [Suite receipts](evidence/security.json).

The 45 rehearsal, recovery and canary tests ran offline. Photo polishing remains disabled. Shopping products have no permanent image-retention grant. QA used repository-owned fixture images. Simulator or emulator success does not establish deployed IAM, real provider availability, real-device privacy enforcement or permission to retain provider images.

## Repeating the offline checks

From a checkout with the pinned dependencies installed, run the following. These commands need no paid provider.

```sh
npm --prefix functions run build
node scripts/check-internal-10c.cjs
node scripts/internal-10c1/verify-recordings.cjs
node scripts/check-beta-local.cjs
PYTHONDONTWRITEBYTECODE=1 python3 scripts/final-model-selection-10b6/test_budget.py
```

For standalone compilation, prepare into a new directory outside the mobile checkout with `node scripts/prepare-cloud-rehearsal.cjs aura-rehearsal-10c <new-directory>`, install only that directory's Functions dependencies and run its Functions build. Use a demo Firebase project for emulator tests. Do not deploy the package.
