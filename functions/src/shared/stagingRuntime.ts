import { setGlobalOptions } from "firebase-functions/v2";
import { isPersonalStaging, STAGING_PRINCIPAL } from "./personalStaging";
if (isPersonalStaging()) setGlobalOptions({minInstances:0,maxInstances:2,serviceAccount:STAGING_PRINCIPAL,region:"us-central1"});
