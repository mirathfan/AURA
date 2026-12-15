"""Read-only preflight before TestFlight submission. Requires gcloud and source read access.

Run from the release checkout with --project <project-id> --ipa <path to signed IPA>.
No account data is read or consent choices submitted. Never execute deployed code.
"""
import argparse
import io
import json
from pathlib import Path
import re
import subprocess
import urllib.parse
import urllib.request
import zipfile

# Check both the writer and the clients of the versioned consent record.
SERVICES = """
setAiConsent resumeClosetAfterAiConsent onClosetItemWriteIndexIntelligence
recoverWardrobeIndexJobs ingestItemFromPhotos transcribeAuraAudio extractOutfitItems
reconstructOutfitLayout polishExtractedAccessory polishProductImage reindexClosetItem
backfillWardrobeIntelligence backfillWardrobeIntelligenceAll retrieveWardrobeContext
previewOutfitGenerationContext retrieveStyleMemoryContext recordOutfitFeedback
askAura askAuraStream runAuraStylingAgent generateOutfitsV1 generateAuraSwipeBatch
parseOutfitIntent outfitChatV1 generateOutfitRecommendations searchLiveProducts
searchVisualProducts previewProductLink extractProductFromUrl importProductLink
refreshShoppingProduct
""".split()


def verify(functions, expected, read_source):
    by_name = {f["name"].split("/")[-1]: f for f in functions}
    # Firebase CLI labels identical function payloads with the same deployment hash.
    versions = {}
    failures = []
    for name in SERVICES:
        function = by_name.get(name)
        if not function or function.get("state") != "ACTIVE":
            failures.append(f"{name} missing or inactive")
            continue
        digest = function.get("labels", {}).get("firebase-functions-hash") or name
        if digest not in versions:
            source = function["buildConfig"]["source"]["storageSource"]
            with zipfile.ZipFile(io.BytesIO(read_source(source))) as archive:
                policy = archive.read("lib/shared/aiConsent.js")
            match = re.search(rb'exports\.AI_CONSENT_VERSION\s*=\s*"([0-9-]+)"', policy)
            versions[digest] = match[1].decode() if match else "unknown"
        if versions[digest] != expected:
            failures.append(f"{name} uses {versions[digest]}")
    if failures:
        raise SystemExit(f"Expected policy {expected}. " + ", ".join(failures))
    print(f"Verified policy {expected} across {len(SERVICES)} active services.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--ipa", type=Path, required=True)
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z][a-z0-9-]{4,28}[a-z0-9]", args.project):
        parser.error("Use an explicit Firebase project ID.")
    ts = (Path(__file__).resolve().parents[1] / "shared/aiConsent.ts").read_text()
    expected = re.search(r'export const AI_CONSENT_VERSION = "([0-9-]+)"', ts)[1]
    with zipfile.ZipFile(args.ipa) as ipa:
        bundle = ipa.read("Payload/AURA.app/main.jsbundle")
        if expected.encode() not in bundle or args.project.encode() not in bundle:
            raise SystemExit("Release bundle is missing the expected project or policy version.")

    token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()

    def get(url):
        request = urllib.request.Request(url, headers={"Authorization": "Bearer " + token,
                                                       "x-goog-user-project": args.project})
        with urllib.request.urlopen(request, timeout=60) as response:
            return response.read()

    def source_bytes(source):
        bucket = urllib.parse.quote(source["bucket"], safe="")
        obj = urllib.parse.quote(source["object"], safe="")
        query = urllib.parse.urlencode({"alt": "media", "generation": source["generation"]})
        return get(f"https://storage.googleapis.com/storage/v1/b/{bucket}/o/{obj}?{query}")

    url = f"https://cloudfunctions.googleapis.com/v2/projects/{args.project}/locations/us-central1/functions"
    page = json.loads(get(url + "?pageSize=500"))
    if page.get("nextPageToken"):
        raise SystemExit("Incomplete functions inventory.")
    verify(page["functions"], expected, source_bytes)


if __name__ == "__main__":
    main()
