import { onSchedule } from "firebase-functions/v2/scheduler";
import { purgeExpiredChannel3Previews } from "./shared/channel3PreviewCache";

// Metadata is usable for at most five minutes; remove expired records every
// minute. This does not authorize durable wardrobe copies of provider images.
export const purgeChannel3Previews = onSchedule({ schedule: "every 1 minutes", region: "us-central1" }, async () => {
  await purgeExpiredChannel3Previews();
});
