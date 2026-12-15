const PROJECT = "aura-rehearsal-20261011";
const NUMBER = "1087494190017";
export const personalStaging = process.env.EXPO_PUBLIC_APP_ENV === "personal-staging";
export const cacheKey = (key:string) => personalStaging ? "staging:"+PROJECT+":"+key : key;
export function clientEnvironmentMatches(mode:string|undefined, config:{projectId?:string;appId?:string;authDomain?:string;storageBucket?:string;messagingSenderId?:string}) {
  if(mode!=="personal-staging") return config.projectId!==PROJECT && !config.appId?.startsWith("1:"+NUMBER+":");
  return config.projectId===PROJECT && config.authDomain===PROJECT+".firebaseapp.com" &&
    config.storageBucket===PROJECT+".firebasestorage.app" && config.messagingSenderId===NUMBER &&
    config.appId==="1:"+NUMBER+":web:65ac1886697e0f3c0a7540";
}
