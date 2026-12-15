"""Verify sanitized Phase 10B.5 receipts without network or provider credentials."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
E = ROOT / 'docs/qa/application-intelligence-10b5-2026-12-07/evidence'


def read(p):
    return json.loads(p.read_text())


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--replayed', type=Path, help='independently regenerated replay JSON')
    args.add_argument('--planned', type=Path, help='independently regenerated future manifest')
    args = args.parse_args()
    rows = read(E/'replay.json')
    audit = read(E/'language-audit.json')
    plan = read(E/'future-plan.json')
    native = read(E/'native.json')
    metrics = read(E/'metrics.json')
    require(len(set((r['case'], r['model']) for r in rows)) == len(rows) == 92, 'replay coverage')
    require(len(audit) == sum(r['schema'] is not None for r in rows) == 76, 'authored response coverage')
    for model in metrics:
        cases = {r['case']: r for r in rows if r['model'] == model}
        require(bool(cases['D']['after']['cards']) and cases['D']['calls'] == 1, 'D validation')
        require(cases['T8']['calls'] == 0 and cases['T8']['after']['reply'] and not cases['T8']['after']['cards'], 'T8 scope')
        require(not metrics[model]['changedCardSequences'] and not metrics[model]['afterDuplicateWarnings'], 'identity or warning regression')
    require(sum(r['repair'] for r in rows) == 1, 'remaining repair')
    require(plan['authorizedNano'] == 0 and plan['dispatchEnabled'] is False, 'financial boundary')
    for budget, group in plan['plans'].items():
        require(group['upperNano'] <= int(budget)*10**9 and group['attempts'] % 4 == 0, 'incomplete or over-budget group')
    require(all(r['persistedText'] and r['persistedCardOrderAndIds'] and r['allIdsInOwnProfile'] for r in native['turns']), 'persisted result')
    t = {v['step']:v for v in native['turns']}
    ids = lambda s: set(t[s]['cards'][0]['ids'])
    require(t['final-three']['cards'][1]['ids'] == t['final-middle']['cards'][0]['ids'], 'displayed middle')
    require(len(ids('final-middle') ^ ids('final-swap')) == 2 and ids('final-middle') == ids('final-undo'), 'edit and restore')
    require(native['restoredSelectionSaved'] and native['liveCalls'] == 0, 'save or transport')
    require(t['final-auth']['catalogFixtureRequests'] == 1 and t['final-refusal']['generationFixtureRequests'] == 0, 'shopping operations')
    require(len(read(E/'preflight.json')) == 28 and all(read(E/'verification.json')['preservation'].values()), 'preservation and preflight')
    require(sum(s['passed'] for s in read(E/'verification.json')['security']) == 254, 'security coverage')
    controls = read(E/'public-occasions.json')
    require(len(controls) == 8 and all(t['schema'] and bool(t['cardCount']) == t['expectedDelivery'] and t['repairAttempt'] != t['expectedDelivery'] for t in controls), 'public request controls')
    privacy = read(E/'consent-retry.json')
    require(privacy['acceptedRevisionUnchangedSinceSeed'] and privacy['afterChatMounted'] and not privacy['beforeChatMounted'] and not privacy['generation'] and not privacy['catalog'], 'privacy confirmation')
    for row in read(E/'subscriptions.json')['final']:
        require(row['balanced'] and row['maxIdenticalCallback'] == 1 and not row['foreignScopedCallbacks'], 'subscription lifecycle')
    require(all(r['matchingOwnerMarker'] and not r['otherMarkerVisible'] for r in read(E/'financial-isolation.json')), 'financial isolation')
    for row in plan['rows']:
        require(len(row['armBodyHashes']) == (4 if row['maxNano'] else 0), 'frozen model request bodies')
    if args.replayed:
        require(read(args.replayed) == rows, 'replay output differs')
    if args.planned:
        require(read(args.planned) == plan, 'dry-run manifest differs')
    print('Verified',len(rows),'pipeline cases,',len(audit),'authored responses and',len(native['turns']),'persisted native turns.')


if __name__ == '__main__':
    main()
