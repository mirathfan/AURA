# Isolated cloud deployment · PASS

The source manifest and live Google inventory agree on 64 second-generation Functions in us-central1. All 64 use the dedicated staging runtime principal and zero minimum instances. Sixty-two have a maximum of two instances and two have a maximum of one. Thirteen Firestore composite/vector indexes were ready. Firestore and Storage rules were deployed to the staging project.

Four enabled schedules handle abandoned wardrobe drafts, wardrobe indexing recovery, deletion recovery and expiry of transient catalog previews. Five Eventarc triggers were registered. Deletion actually advanced through its worker and scheduled recovery. Background embeddings produced independently settled receipts. Registration alone does not prove every possible scheduled outcome.

The project already had billing attached. No plan, billing account, paid EAS build or Channel3 credit was purchased. An initial batch of 53 cloud builds failed on build IAM. The staging build principal received the scoped Run Builder role. Five newly created, never-serving placeholders were removed before their successful redeployment. The final inventory contains every declared service. An artifact cleanup policy bounds retained build images. Initial failures and subsequent deployments can still incur infrastructure charges.

**Infrastructure cost remains unmeasured.** Cloud Build, Artifact Registry, Secret Manager, Cloud Run requests, scheduled jobs and storage can incur charges with zero minimum instances. There was no phase-specific billing export or invoice available. Review the [Cloud Billing reports](https://console.cloud.google.com/billing) for the staging project. OpenAI spending is accounted separately.
