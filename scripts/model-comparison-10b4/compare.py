"""Offline by default. Run from the isolated, clean, built benchmark root."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import http.client
import json
import os
import secrets
import subprocess
import sys
import time

from guard import Guard, RATES, LIMIT, digest, encode, payload, ceiling

HERE = Path(__file__).resolve().parent
ROOT = Path.cwd()
INV = "docs/qa/live-intelligence-10b-2026-12-07/evidence/frozen-plan.json"
CANDIDATE = "5c9ff954781d0c8003126496a462c454d2f7b737"
FILES = ["compare.py", "guard.py", "bench.cjs", "cases.json", "rubric.json"]
MODELS = list(RATES)


def read(p):
    return json.loads(p.read_bytes())


def save(p, value):
    with p.open("xb") as f:
        f.write(json.dumps(value, ensure_ascii=False, indent=2).encode() + b"\n")
        f.flush()
        os.fsync(f.fileno())


def replay(t, history, raw=None):
    result = subprocess.check_output(["node", HERE / "bench.cjs"],
                                     input=encode(dict(spec=t, history=history, raw=raw)),
                                     timeout=30)
    return json.loads(result.split(b"RESULT ")[-1])


def cap(t):
    return 4096 if t.get("count") == 3 else 3072


def hashes():
    return {**{p: digest((HERE/p).read_bytes()) for p in FILES},
            INV: digest(Path(INV).read_bytes())}


def freeze(base, cases):
    rng = secrets.SystemRandom()
    entries, mapping = [], {}
    labels = ["Birch", "Dune", "Reed", "Tide"]
    rng.shuffle(labels)
    order = MODELS.copy()
    rng.shuffle(order)
    for n, t in enumerate(cases):
        key = t["id"]
        if t["track"] == "A":
            rng.shuffle(labels)
        mapping[key] = dict(zip(MODELS, labels))
        row = dict(id=key, order=order[n % 4:] + order[:n % 4], cap=cap(t))
        if t["track"] == "A" or key == "T1":
            a = replay(t, [])
            row.update({k: a[k] for k in ("profile", "profileSize", "candidateIds", "preferences")})
            if a.get("body"):
                row["sha256"] = digest(encode(a["body"]))
                row["maxNano"] = {m: ceiling(payload(a["body"], m, cap(t))) for m in MODELS}
            elif key != "I" or not a.get("out"):
                raise ValueError(key)
        elif key not in ("T3", "T5", "T8"):
            row["maxNano"] = {m: 40000*p[2] + cap(t)*p[3] for m, p in RATES.items()}
        entries.append(row)
    save(base/"key.json", mapping)
    save(base/"freeze.json", dict(candidate=CANDIDATE, hashes=hashes(), cases=entries,
                                  maxNano=LIMIT, rates=RATES, keyCommitment=digest((base/"key.json").read_bytes()),
                                  expectedAttempts=sum(len(v.get("maxNano", {})) for v in entries),
                                  initialFourNano=sum(sum(v["maxNano"].values()) for v in entries[:4]),
                                  policy="Matched groups only while full reservation fits. No retries."))
    print("frozen", len(entries), read(base/"freeze.json")["initialFourNano"])


def send(guard, data, secret):
    guard.claim(data)
    conn = http.client.HTTPSConnection("api.openai.com", timeout=90)
    start = time.monotonic()
    record = dict(size=len(data), reserved=ceiling(data), hash=digest(data))
    try:
        conn.request("POST", "/v1/responses", body=data,
                     headers={"Content-Type": "application/json", "Authorization": "Bearer " + secret})
        res = conn.getresponse()
        content = res.read()
        record.update(ms=(time.monotonic()-start)*1000, status=res.status)
        obj = json.loads(content)
        record["response"] = obj
        if res.status == 200:
            record["usage"] = guard.settle(data, obj)
            record["text"] = "".join(part["text"] for item in obj["output"]
                                     for part in item.get("content", []) if part["type"] == "output_text")
    except Exception as err:
        record["error"] = type(err).__name__
    finally:
        conn.close()
    return record


def live(base, cases, keyfile, until):
    plan = read(base/"freeze.json")
    if (hashes() != plan["hashes"] or digest((base/"key.json").read_bytes()) != plan["keyCommitment"]
            or subprocess.check_output(["git", "rev-parse", "HEAD"]).decode().strip() != CANDIDATE
            or subprocess.check_output(["git", "status", "--porcelain"])):
        raise ValueError("candidate mismatch")
    secret = next(line.split("=", 1)[1].strip().strip("'\"") for line in keyfile.read_text().splitlines()
                  if line.startswith("OPENAI_API_KEY="))
    guard = Guard(base/"spend.sqlite")
    results = base/"results"
    results.mkdir(exist_ok=True)
    history = {m: [] for m in MODELS}
    for t, row in zip(cases, plan["cases"]):
        key = t["id"]
        dest = results/(key+".json")
        order = row["order"]
        if dest.exists():
            records = read(dest)
        else:
            def prepare(m):
                return replay(t, history[m] if t["track"] == "B" else [])
            with ThreadPoolExecutor(4) as pool:
                batch = list(pool.map(prepare, order)) if t["track"] == "B" else [prepare(order[0])]*4
            pending = dict(zip(order, batch))
            records = {m: {"result": a} for m, a in pending.items()}
            if "maxNano" in row:
                if not all(a.get("body") for a in batch):
                    print(key, "incomplete inputs, halt", flush=True)
                    save(base/(key+"-incomplete.json"), records)
                    return
                if "sha256" in row and any(digest(encode(a["body"])) != row["sha256"] for a in batch):
                    raise ValueError("drift")
                group = {m: payload(a["body"], m, cap(t)) for m, a in pending.items()}
                try:
                    guard.reserve(key, group)
                except OverflowError:
                    print(key, "cap reached")
                    return

                def process(m):
                    rec = send(guard, group[m], secret)
                    save(base/(key+"-"+m+".private"), rec)
                    if rec.get("text"):
                        a = replay(t, history[m] if t["track"] == "B" else [], rec["text"])
                        if a["body"] != pending[m]["body"]:
                            raise ValueError("validation context drift")
                        a["prepareMs"] = pending[m]["prepareMs"]
                        rec["result"] = a
                    else:
                        rec["result"] = pending[m]
                    return rec

                with ThreadPoolExecutor(4) as pool:
                    records = dict(zip(order, pool.map(process, order)))
            elif any(a.get("body") for a in batch):
                raise ValueError("unplanned call")
            save(dest, records)
            print(key, "paid", sum("reserved" in v for v in records.values()),
                  "settled", sum("usage" in v for v in records.values()),
                  "visible", sum(bool(v["result"].get("out")) for v in records.values()),
                  "heldNano", guard.total(), flush=True)
        if t["track"] == "B":
            for m in order:
                history[m].append(dict(query=t["query"], out=records[m]["result"].get("out")))
        if key == until or any("reserved" in rec and "usage" not in rec for rec in records.values()):
            return


if __name__ == "__main__":
    os.umask(0o077)
    cases = read(HERE/"cases.json")
    base = Path(sys.argv[2]).resolve()
    if base == ROOT or ROOT in base.parents:
        raise ValueError("private directory outside checkout required")
    if sys.argv[1] == "freeze":
        base.mkdir(exist_ok=True, mode=0o700)
        freeze(base, cases)
    elif sys.argv[1] == "authorized-live-10b4" and len(sys.argv) == 5:
        live(base, cases, Path(sys.argv[3]), sys.argv[4])
    else:
        raise ValueError("see instructions")
