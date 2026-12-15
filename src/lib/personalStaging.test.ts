import { clientEnvironmentMatches } from "./personalStaging";
const p="aura-rehearsal-20261011",config={projectId:p,authDomain:p+".firebaseapp.com",storageBucket:p+".firebasestorage.app",appId:"1:1087494190017:web:65ac1886697e0f3c0a7540",messagingSenderId:"1087494190017"};
it("requires all staging identities and an explicit staging build",()=>{
 expect(clientEnvironmentMatches("personal-staging",config)).toBe(true);
 expect(clientEnvironmentMatches(undefined,config)).toBe(false);
 for(const key of Object.keys(config)) expect(clientEnvironmentMatches("personal-staging",{...config,[key]:"other"})).toBe(false);
 expect(clientEnvironmentMatches("production",{projectId:"another-project"})).toBe(true);
});
