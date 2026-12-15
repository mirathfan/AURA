// Local evaluation transport. The caller supplies an already-open cumulative ledger.
// Deliberately uses one fetch, no redirects and no retries for each reservation.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');

function createEvaluationHandler({ budget, token, controlPath, frozenPath, evidenceDir, getKey,
  upstreamFetch = fetch, timeoutMs = 60000 }) {
  fs.mkdirSync(evidenceDir, { recursive: true, mode: 0o700 });
  let busy = false;
  const record = (name, data) => fs.writeFileSync(path.join(evidenceDir, name), JSON.stringify(data, null, 2), { mode: 0o600, flag: 'wx' });
  return async function handler(req, res) {
    const fail = (status, message) => { if (!res.headersSent) res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message } })); };
    if (req.method !== 'POST' || req.url !== '/v1/responses' || req.headers.authorization !== `Bearer ${token}`) return fail(403, 'Evaluation endpoint or authorization rejected.');
    if (busy) return fail(409, 'An evaluation request is already active.');
    busy = true;
    let reservation, started, settled = false;
    try {
      const control = JSON.parse(fs.readFileSync(controlPath, 'utf8'));
      const frozenBytes = fs.readFileSync(frozenPath), frozen = JSON.parse(frozenBytes);
      if (control.frozenSha256 !== hash(frozenBytes) || !frozen.scenarios.some(row => row.id === control.scenario && row.stage === control.stage)) throw new Error('Frozen evaluation scenario mismatch.');
      if (!['dry', 'live'].includes(control.mode)) throw new Error('Paid evaluation is disabled.');
      const buffers = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 100000) throw new Error('Request body too large.'); buffers.push(chunk); }
      const args = JSON.parse(Buffer.concat(buffers).toString('utf8'));
      const proof = budget.preview(args, { stage: control.stage });
      if (control.mode === 'dry') {
        record(`dry-${control.scenario}-${Date.now()}.json`, { scenario: control.scenario, frozenSha256: control.frozenSha256, proof, request: args, upstreamCalls: 0 });
        return fail(503, 'Zero-cost evaluation dry run: request was validated but not transmitted.');
      }
      if (!control.dryRunVerified) throw new Error('Zero-cost dry-run verification required.');
      const key = getKey(); if (!key || typeof key !== 'string') throw new Error('Development credential unavailable.');
      reservation = budget.reserve(args, { stage: control.stage, scenario: control.scenario });
      started = performance.now();
      record(`attempt-${reservation.number}-request.json`, { scenario: control.scenario, body: reservation.body, proof });
      const response = await upstreamFetch('https://api.openai.com/v1/responses', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(reservation.body),
      });
      const firstByteMs = Math.round(performance.now() - started);
      const contentType = response.headers.get('content-type') || 'application/json';
      res.writeHead(response.status, { 'content-type': contentType, 'cache-control': 'no-store' });
      let content = '', firstTokenMs;
      for await (const chunk of response.body) {
        content += Buffer.from(chunk).toString('utf8');
        if (content.length > 4e6) throw new Error('Response exceeded the local evidence limit.');
        if (firstTokenMs == null && /"type"\s*:\s*"response\.output_text\.delta"/.test(content)) firstTokenMs = Math.round(performance.now() - started);
        res.write(chunk);
      }
      let result;
      if (contentType.includes('text/event-stream')) {
        for (const line of content.split('\n')) if (line.startsWith('data: {')) {
          try { const event = JSON.parse(line.slice(6)); if (event.response) result = event.response; } catch { /* Partial/non-JSON SSE is not usage evidence. */ }
        }
      } else { try { result = JSON.parse(content); } catch { /* Missing usage retains the full reservation. */ } }
      const attempt = budget.settle(reservation.number, { status: response.ok && result?.status !== 'failed' ? 'completed' : 'failed',
        usage: result?.usage, responseModel: result?.model, httpStatus: response.status, durationMs: performance.now() - started, firstByteMs, firstTokenMs });
      settled = true;
      record(`attempt-${reservation.number}-response.json`, { attempt, result, rawSSE: contentType.includes('text/event-stream') ? content : undefined });
      res.end();
    } catch (error) {
      // Do not serialize upstream errors or headers: they may contain credentials.
      if (reservation && !settled) budget.settle(reservation.number, { status: 'failed', durationMs: performance.now() - started });
      fail(503, reservation ? 'Evaluation upstream attempt failed; its full reservation remains charged to the limit.' : String(error.message || 'Evaluation request blocked.'));
    } finally { busy = false; }
  };
}
module.exports = { createEvaluationHandler };
