# Deletion runtime package

This packages the existing compiled deletion/recovery handlers without the AI,
image-processing or provider dependencies used by the rest of the backend.
The entry point sets zero idle instances and a one-instance/concurrency limit.
Deployment flags must repeat those limits: `gcloud functions deploy` does not
interpret Firebase's deployment metadata the way the Firebase CLI does.

From the repository root, after `npm --prefix functions run build`:

```sh
node scripts/package-deletion-runtime.cjs /absolute/new/output/directory
```

The December 2 isolated deployment used exactly these 19 files: three package
files and sixteen compiled modules. The dependency lock resolves
`firebase-admin` 13.10.0 and `firebase-functions` 7.4.0. The main functions
workspace lock resolves Functions 7.3.2; do not substitute that lock and claim
the same tested artifact. Keep this lock with the release evidence.

Required runtime configuration:

- `FIREBASE_CONFIG`: JSON containing the explicit project ID and default bucket.
- `GCLOUD_PROJECT`: the same explicit project ID.
- **Event handlers only:** `FUNCTION_SIGNATURE_TYPE=cloudevent`. Without it,
  a gcloud deployment can pass HTTP request objects to a CloudEvent handler.
- HTTP callable/scheduler handlers retain the HTTP signature.

The runtime needs Firestore access, Auth get/delete for account recovery, and
get/list/delete access to only its own Storage bucket. It needs no provider key,
Apple key, Storage create permission, Auth create permission, Editor role or
production access from the isolated project.

The recovery HTTP service stays private and is invoked by its dedicated
Scheduler identity. Eventarc has invocation permission only on its target
service. The client callable can become publicly reachable only after its
authentication/isolation tests and the matching rules/indexes pass; it still
requires a valid Firebase user and rejects cross-account requests.

Deploying this package **does not enable destructive media cleanup**. That
requires the separate operator-owned `releaseControl/mediaSafety` switch and
the legacy-writer/upload drain gates. Preserve that switch when fixing the
missing callable. Pending image cleanup is not proof of physical erasure.
