#!/usr/bin/env node
// LOCAL QA ONLY. Never start this server in a deployed environment.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { openCumulativeBudget } = require('./lib/cumulativeEvalBudget.cjs');
const { createEvaluationHandler } = require('./lib/cumulativeEvalTransport.cjs');
const config = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (!path.isAbsolute(config.authorizationPath) || !path.isAbsolute(config.controlPath) || !config.token || config.port !== 18091) throw new Error('Invalid private evaluation configuration.');
const budget = openCumulativeBudget(config.authorizationPath);
const handler = createEvaluationHandler({ ...config, budget, getKey() {
  const line = fs.readFileSync(config.secretPath, 'utf8').split(/\r?\n/).find(row => /^OPENAI_API_KEY\s*=/.test(row));
  return line?.slice(line.indexOf('=') + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
} });
http.createServer(handler).listen(config.port, '127.0.0.1', () => console.log('Local cumulative evaluation broker ready; credential not logged.'));
