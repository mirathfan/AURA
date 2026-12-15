"""Deploy a prepared AURA staging package after checking its target and caller."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import urllib.request

PROJECT = "aura-rehearsal-20261011"
NUMBER = "1087494190017"
APP = "1:1087494190017:web:65ac1886697e0f3c0a7540"

def deploy():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True, choices=[PROJECT])
    parser.add_argument("--account", required=True, help="Expected active staging administrator")
    parser.add_argument("--package", type=Path, required=True)
    parser.add_argument("--only", required=True, choices=["functions", "firestore:rules", "firestore:indexes", "storage"])
    allowed = ["previewProductLink", "extractProductFromUrl", "importProductLink", "searchLiveProducts", "refreshShoppingProduct", "searchVisualProducts", "runAuraStylingAgent"]
    parser.add_argument("--shopping-only", action="store_true")
    args = parser.parse_args()
    if args.shopping_only:
        if args.only != "functions":
            parser.error("--shopping-only requires --only functions")
        args.only = ",".join("functions:" + name for name in allowed)
    path = args.package.resolve()
    manifest = json.loads((path / "personal-staging.json").read_text())
    if (manifest.get("project"), manifest.get("number")) != (PROJECT, NUMBER):
        raise SystemExit("Prepared staging package identity mismatch")
    if any(os.getenv(k) for k in ("GOOGLE_APPLICATION_CREDENTIALS", "FIRESTORE_EMULATOR_HOST", "FUNCTIONS_EMULATOR", "FIREBASE_TOKEN", "AURA_INTERNAL_STYLIST")):
        raise SystemExit("Conflicting credential or emulator override")
    def cloud(*cmd):
        return subprocess.check_output(["gcloud", *cmd], text=True).strip()
    if cloud("auth", "list", "--filter=status:ACTIVE", "--format=value(account)") != args.account:
        raise SystemExit("Unexpected active cloud account")
    token = cloud("auth", "print-access-token")
    def read(resource):
        url = "https://firebase.googleapis.com/v1beta1/projects/" + PROJECT + resource
        req = urllib.request.Request(url, headers={"Authorization": "Bearer " + token, "x-goog-user-project": PROJECT})
        with urllib.request.urlopen(req, timeout=30) as result:
            return json.load(result)
    project, app = read(""), read("/webApps/" + APP)
    if (project.get("projectId"), str(project.get("projectNumber")), app.get("projectId"), app.get("appId")) != (PROJECT, NUMBER, PROJECT, APP):
        raise SystemExit("Remote staging identity mismatch")
    cmd = ["firebase", "deploy", "--project", PROJECT, "--account", args.account, "--only", args.only, "--non-interactive"]
    print("Verified staging ID, number, application and administrator. Deploying " + args.only, flush=True)
    subprocess.run(cmd, cwd=path, env={**os.environ,"GCLOUD_PROJECT":PROJECT,"AURA_PERSONAL_STAGING":"1"}, check=True)
if __name__ == "__main__":
    deploy()
