'use strict';

const fs = require('node:fs');
const { parseEnv } = require('node:util');

const required = [
  'EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_APP_ID',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID', 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
];

function verifyIosReleaseBundle(bytes, env, expectedProject) {
  if (!expectedProject || expectedProject.startsWith('demo-') ||
      env.EXPO_PUBLIC_FIREBASE_PROJECT_ID !== expectedProject) {
    throw new Error('Release Firebase project mismatch');
  }
  if (env.EXPO_PUBLIC_AURA_USE_EMULATORS === '1') throw new Error('Release emulator routing is enabled');
  const stage = expectedProject === 'aura-rehearsal-20261011';
  const fields = stage ? [...required.slice(0, 6), 'EXPO_PUBLIC_APP_ENV'] : required;
  if (stage && (env.EXPO_PUBLIC_APP_ENV !== 'personal-staging' ||
      env.EXPO_PUBLIC_FIREBASE_APP_ID !== '1:1087494190017:web:65ac1886697e0f3c0a7540' ||
      env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN !== expectedProject + '.firebaseapp.com' ||
      env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET !== expectedProject + '.firebasestorage.app' ||
      env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID !== '1087494190017' ||
      ['closet-app-57146', 'EXPO_DEV_LAUNCHER', 'sk-proj-'].some(x => bytes.includes(Buffer.from(x))))) {
    throw new Error('Invalid staging Release identity or payload');
  }
  for (const name of fields) {
    const value = env[name]?.trim();
    if (!value || value.length < 5 || !bytes.includes(Buffer.from(value))) {
      throw new Error('Missing public configuration in iOS bundle for ' + name);
    }
  }
  for (const marker of ['__AURA_LIVE_BRIDGE__', '__AURA_LIVE_STATUS__', '/qa-live-instrumentation']) {
    if (bytes.includes(Buffer.from(marker))) throw new Error('Private QA instrumentation in iOS bundle');
  }
  return fields.length;
}
module.exports = { verifyIosReleaseBundle, required };
if (require.main === module) {
  const [bundle, envPath, project] = process.argv.slice(2);
  if (!bundle || !envPath || !project) throw new Error('Pass main.jsbundle, the private public-config env file and expected Firebase project');
  const count = verifyIosReleaseBundle(fs.readFileSync(bundle), parseEnv(fs.readFileSync(envPath, 'utf8')), project);
  console.log('Verified ' + count + ' public configuration fields in the built iOS bundle.');
}
