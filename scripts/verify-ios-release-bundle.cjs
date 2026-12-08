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
  for (const name of required) {
    const value = env[name]?.trim();
    if (!value || value.length < 5 || !bytes.includes(Buffer.from(value))) {
      throw new Error('Missing public configuration in iOS bundle for ' + name);
    }
  }
  for (const marker of ['__AURA_LIVE_BRIDGE__', '__AURA_LIVE_STATUS__', '/qa-live-instrumentation']) {
    if (bytes.includes(Buffer.from(marker))) throw new Error('Private QA instrumentation in iOS bundle');
  }
  return required.length;
}
module.exports = { verifyIosReleaseBundle, required };
if (require.main === module) {
  const [bundle, envPath, project] = process.argv.slice(2);
  if (!bundle || !envPath || !project) throw new Error('Pass main.jsbundle, the private public-config env file and expected Firebase project');
  const count = verifyIosReleaseBundle(fs.readFileSync(bundle), parseEnv(fs.readFileSync(envPath, 'utf8')), project);
  console.log('Verified ' + count + ' public configuration fields in the built iOS bundle.');
}
