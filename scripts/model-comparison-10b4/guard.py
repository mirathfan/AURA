"""Phase 10B.4. Integer nano-USD. No retries, releases or resets."""
import hashlib
import json
import re
import sqlite3
from contextlib import contextmanager

LIMIT = 5_000_000_000
RATES = {
    "gpt-5.4-mini-2026-03-17": (750, 75, 750, 4500),
    "gpt-6-luna": (100, 10, 125, 500),
    "gpt-6.2-sol": (2000, 100, 2500, 10000),
    "gpt-6.2-astra": (8000, 400, 10000, 40000),
}


def digest(b):
    return hashlib.sha256(b).hexdigest()


def encode(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":")).encode()


def payload(body, model, cap):
    if model not in RATES or cap not in (3072, 4096) or set(body) != {"input", "text"}:
        raise ValueError("unsupported request")
    msgs = body["input"]
    if [m["role"] for m in msgs] != ["developer", "user"] or any(
            set(m) != {"role", "content"} for m in msgs):
        raise ValueError("unexpected instructions")
    parts = msgs[1]["content"]
    if (not isinstance(msgs[0]["content"], str) or len(parts) != 1
            or set(parts[0]) != {"type", "text"} or parts[0]["type"] != "input_text"
            or not isinstance(parts[0]["text"], str)
            or body["text"]["format"]["type"] != "json_schema"):
        raise ValueError("text only")
    data = encode(dict(body, model=model, service_tier="default", store=False,
                       max_output_tokens=cap))
    if len(data) + 4096 > 40000:
        raise ValueError("input bound")
    return data


def ceiling(data):
    o = json.loads(data)
    model = o.pop("model")
    cap = o.pop("max_output_tokens")
    if o.pop("store") is not False or o.pop("service_tier") != "default" or payload(o, model, cap) != data:
        raise ValueError("unsigned option")
    return (len(data) + 4096) * RATES[model][2] + cap * RATES[model][3]


def account(data, response):
    req = json.loads(data)
    model = req["model"]
    if (not re.fullmatch(re.escape(model) + r"(?:-\d{4}-\d{2}-\d{2})?", response["model"])
            or response["status"] != "completed" or response["service_tier"] != "default"):
        raise ValueError("unconfirmed response")
    u = response["usage"]
    i, o, total = u["input_tokens"], u["output_tokens"], u["total_tokens"]
    c = u["input_tokens_details"]["cached_tokens"]
    q = u["output_tokens_details"]["reasoning_tokens"]
    if (any(type(n) is not int or n < 0 for n in (i, o, total, c, q))
            or not 0 < i <= len(data) + 4096 or not 0 < o <= req["max_output_tokens"]
            or total != i + o or c > i or q > o):
        raise ValueError("inconsistent usage")
    normal, hit, write, out = RATES[model]
    return {"input": i, "output": o, "cached": c, "reasoning": q,
            "ordinaryNano": (i-c)*normal + c*hit + o*out,
            "highNano": i*write + o*out}


class Guard:
    def __init__(self, db):
        self.db = str(db)
        with self.transaction() as con:
            con.execute("""CREATE TABLE IF NOT EXISTS attempts(
                scenario TEXT, model TEXT, hash TEXT UNIQUE, state TEXT,
                reserved INTEGER, held INTEGER, PRIMARY KEY(scenario,model))""")

    @contextmanager
    def transaction(self):
        con = sqlite3.connect(self.db, timeout=30)
        try:
            con.execute("PRAGMA synchronous=FULL")
            con.execute("BEGIN IMMEDIATE")
            yield con
            con.commit()
        finally:
            con.close()

    def total(self):
        with self.transaction() as con:
            return con.execute("SELECT coalesce(sum(held),0) FROM attempts").fetchone()[0]

    def reserve(self, scenario, group):
        if set(group) != set(RATES):
            raise ValueError("incomplete comparison")
        with self.transaction() as con:
            for model, data in group.items():
                if json.loads(data)["model"] != model:
                    raise ValueError("model mismatch")
                cost = ceiling(data)
                con.execute("INSERT INTO attempts VALUES(?,?,?,?,?,?)",
                            (scenario, model, digest(data), "reserved", cost, cost))
            if con.execute("SELECT sum(held) FROM attempts").fetchone()[0] > LIMIT:
                raise OverflowError("stop before dispatch")

    def claim(self, data):
        with self.transaction() as con:
            if con.execute("UPDATE attempts SET state='sent' WHERE hash=? AND state='reserved'",
                           (digest(data),)).rowcount != 1:
                raise ValueError("missing or already dispatched")

    def settle(self, data, response):
        usage = account(data, response)
        amount = usage["highNano"]
        with self.transaction() as con:
            if con.execute("""UPDATE attempts SET state='settled', held=?
                            WHERE hash=? AND state='sent' AND reserved>=?""",
                           (amount, digest(data), amount)).rowcount != 1:
                raise ValueError("unmatched response")
        return usage
