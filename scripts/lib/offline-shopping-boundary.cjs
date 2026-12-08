// Standalone scoring benchmarks must never contact a provider, Firebase, or
// native storage. Native facades only permit module loading; use fails closed.
const Module = require('node:module');
const deny = () => { throw new Error('OFFLINE_SHOPPING_EVAL_IO_FORBIDDEN'); };
global.fetch = deny;
for (const protocol of ['node:http', 'node:https']) {
  require(protocol).request = deny;
  require(protocol).get = deny;
}
const load = Module._load;
Module._load = function (request, parent, ...rest) {
  if (request === 'react-native-mmkv') return { createMMKV: () => ({ getString: deny, set: deny, remove: deny, getAllKeys: deny }) };
  if (request === 'react-native') return { Alert: { alert: deny }, Platform: { OS: 'ios' } };
  return load.call(this, request, parent, ...rest);
};
