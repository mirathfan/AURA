> Historical QA summary. Private captures, raw service records and workstation artifacts remain local.

# Zara shared-link investigation · December 2, 2026

**December 4 follow-up.** The live Channel3 test (local evidence) verified that Zara US variant `548926880` corresponds to Chocolate, reference `0155/751/717`, and matched the photo. The AURA simulator results below describe the direct importer.

**Automatic import remains blocked for the [exact US overshirt link](https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=548926880&utm_campaign=productShare&utm_medium=mobile_sharing_iOS&utm_source=red_social_movil).** The first failing operation was Zara’s product-details request for product ID 548926880. Both available page readers subsequently received a challenge. No overshirt record was saved.

| Source or action | Observed result | What AURA did |
|---|---|---|
| Functions → US products-details, requesting 548926880 | HTTP 403. No usable catalog payload. | Discarded the denial and fetched the product page. |
| Functions → selected US product page | HTTP 200 with challenge markup. | Classified it as blocked and returned FETCH_BLOCKED. |
| Simulator → selected US product page after callable failure | HTTP 200, 2,759 HTML characters on the observed Search. The requested v1 was present in the final URL and in the body. No product node, product ID field, garment name, or product OG image. Challenge marker present. | The client parser returned null. There was no candidate for the H&M fallback or a second callable. |
| Public US base listing without v1 | The indexed listing identifies Chocolate, ref. 0155/751/717. | This listing does not establish the selected variant or its photo. |
| Existing catalog integrations | The shopping integration searches Google Shopping by text. Skimlinks wraps outbound links. Neither provides an authorized Zara variant-to-color-and-image lookup. | No exact catalog record was available to use. |

The missing dependency is a permitted product response or licensed catalog feed with the exact selected variant ID, its garment and color, and its corresponding image. The blocked responses provide no evidence that the link expired. Client trace (local evidence) · Callable trace (local evidence)

The follow-up source audit (local evidence) covers the local cache, catalog access, a two-color cache regression and a fresh Puma save/reopen control. It includes the specific merchant record needed to resume the Zara acceptance test.

## What changed since June

| Checkout | Client and callable behavior | Consequence for this URL |
|---|---|---|
| June 21, f5f954a | The client ran its preview builder first and passed available preview data to previewProductLink. The server’s blocked-store fallback already restricted client evidence to safe H&M data. | With the HTML observed today, the June client parser would also return null. This comparison cannot establish what Zara served in June. |
| August 23, ecfd258 | Moved primary extraction to Firebase via extractProductFromUrl. Added dedicated Zara products-details retrieval. | The selected ID survived the migration. The endpoint can resolve it when it supplies the matching catalog data. |
| December checkout, 3ebc65a | First callable sends URL only. A blocked-store error triggers the phone preview builder for Zara too. Only eligible H&M previews proceed to the recovery callable. Current code also recognizes HTTP 200 challenge pages. | Observed the phone fetch and parse. Restoring the June call order would provide no garment data on this response. |

## Simulator coverage

The dedicated AURA Product Links QA simulator ran com.kasat.aura 1.0.0 (9), iOS 27.2, with the local development bundle. The relevant client source matched release/beta-2026-12-01 before temporary diagnostics. The observed callable was us-central1-extractProductFromUrl on the local demo-aura-local project. The physical iPhone’s failure was user-reported. Its build and callable environment were not independently inspected. Runtime evidence (local evidence)

The test seeded the native clipboard with the exact shared URL and used Closet → + → Paste Product Link. Paste starts a lookup automatically. Search on the resulting sheet exercised an explicit retry. Only sanitized field presence, counts, status, and routing information were retained for the phone trace.

| Live URL | Outcome |
|---|---|
| [Overshirt, 548926880](https://www.zara.com/us/en/faux-leather-regular-fit-overshirt-p00155751.html?v1=548926880&utm_campaign=productShare&utm_medium=mobile_sharing_iOS&utm_source=red_social_movil) | Blocked before preview. No garment or color verified. Simulator (local evidence) |
| [Dress, 547664352](https://www.zara.com/us/en/strappy-strapless-mini-dress-p03152204.html?v1=547664352) | Also blocked. The simulator received a challenge and the preview parser returned null. Phone trace (local evidence) · Simulator (local evidence) |
| [Puma tee, swatch 02](https://us.puma.com/us/en/pd/ess-no--1-logo-tee-us-men/689340?swatch=02) | Reviewed the white tee, saved once, waited for confirmation, closed the sheet, terminated and relaunched AURA, and opened its Closet card. The new item ID matched the reopened detail route. Record count went from 16 to 17. PUMA, Tops, Puma White, USD 11.99, and the swatch-specific source link persisted. Preview (local evidence) · Reopened detail (local evidence) · Record (local evidence) |

No deployment or TestFlight submission.

## Local correction and regression checks

The dedicated Zara adapter previously selected the first returned product and could use its first color when no color matched the explicit ID. The correction in `functions/src/shared/productLinkExtractor.ts` selects the matching product and color before reading its images. A base URL without a selected variant can still use a single product listing. For an explicit v1, the HTML fallback requires a structured Product for the requested listing and variant with its own name, color, and image. Unqualified OpenGraph images cannot fill that gap. Existing URL and image safety checks still apply.

`functions/src/shared/auraUrlCandidatePreview.ts` excludes unverified legacy client preview data for Zara URLs with an explicit v1. That client payload has no evidence tying its image to the selected color. No app or screenshot-recovery code was changed.

The new cases in `functions/src/shared/productExtractionMigration.test.ts` reproduced the wrong product/color selection, default listing image fallback and unbound legacy preview using fixtures. **49 extraction tests passed** with the changes. Functions build and scoped diff check passed. Root lint reported nine warnings and Functions lint two warnings, both with zero errors. Commands included `npm run lint` at the root, and `npm run build`, `npm run lint`, and `npm test -- --runInBand --runTestsByPath src/shared/productExtractionMigration.test.ts` in Functions.

The local emulator loaded the compiled correction. Fresh Search requests on that build still returned 403 for Zara products-details and HTTP 200 challenge HTML on the page. The final overshirt Search was trace 3a4e5b57 and the second Zara variant Search was fbf15c2c. Both phone parsers returned null. The Puma control was saved once before the Zara-only correction and its live preview was repeated after it. The tested correction prevents an incorrect variant from being accepted. It has no effect on access to Zara.
