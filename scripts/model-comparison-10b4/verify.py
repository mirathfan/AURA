"""Verify the sanitized run offline and print configurable generation projections."""
from pathlib import Path
import argparse
import hashlib
import json
from statistics import mean, median

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
REPORT = ROOT / "docs/qa/model-comparison-10b4-2026-12-07"
E = REPORT / "evidence"


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify():
    plan = read(E / "freeze.json")
    commitment = read(E / "score-commitment.json")
    assert sha(E / "blind.json") == commitment["anonymousScores"]
    assert sha(REPORT / "BLIND_FASHION_REVIEW.md") == commitment["review"]
    assert sha(E / "key.json") == plan["keyCommitment"] == commitment["key"]
    for path, value in plan["hashes"].items():
        file = (ROOT if "/" in path else HERE) / path
        # Git publication removed one trailing empty line from these frozen sources.
        original = file.read_bytes() + (b"\n" if path in ("compare.py", "guard.py", "bench.cjs") else b"")
        assert hashlib.sha256(original).hexdigest() == value
    rows = read(E / "measurements.json")
    blind = read(E / "blind.json")
    keys = read(E / "key.json")
    summary = read(E / "summary.json")
    assert len(rows) == len({(v["model"], v["case"]) for v in rows}) == 76
    assert sum(v["highNano"] for v in rows) <= plan["maxNano"]
    held = 0
    for case in plan["cases"]:
        group = [v for v in rows if v["case"] == case["id"]]
        assert len(group) == (4 if "maxNano" in case else 0)
        if "sha256" in case:
            assert {v["promptHash"] for v in group} == {case["sha256"]}
        assert held + sum(v["reservedNano"] for v in group) <= plan["maxNano"]
        held += sum(v["highNano"] for v in group)
    for v in rows:
        u, c, w, o = plan["rates"][v["model"]]
        amount = ((v["input"] - v["cached"] - v["writes"]) * u +
                  v["cached"] * c + v["writes"] * w + v["output"] * o)
        assert amount == v["estimatedNano"] <= v["highNano"] <= v["reservedNano"]
        assert v["highNano"] == v["input"] * w + v["output"] * o
        assert v["reservedNano"] == (v["bytes"] + 4096) * w + v["cap"] * o
        assert v["reasoning"] <= v["output"] <= v["cap"]
        assert v["input"] <= v["bytes"] + 4096 <= 40000
        assert v["label"] == keys[v["case"]][v["model"]]
        card = next(a for a in blind[v["case"]] if a["label"] == v["label"])
        looks = card["looks"] or card["rawLooks"]
        scores = card["scores"][:len(looks)]
        assert v["fashion"] == mean(mean(a["fashion"]) for a in scores)
        assert v["language"] == mean(scores[0]["language"])
        assert v["instruction"] == int(scores[0]["checks"][0])
    for model, s in zip(plan["rates"], summary):
        group = [v for v in rows if v["model"] == model]
        delivered = [v for v in group if v["visible"] and v["case"] != "R"]
        assert len(group) == 19 and len(delivered) == s["rated"]
        assert s["cost"] == sum(v["estimatedNano"] for v in group) / 1e9
        assert s["median"] == round(median(v["e2eMs"] for v in group) / 1000, 4)
        for field in ("fashion", "compatibility", "personalization", "language"):
            assert s[field] == round(mean(v[field] for v in delivered), 4)
    print("Verified", len(rows), "attempts and", held, "nano-USD upper bound")
    return summary


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Assertions must be enabled")
    parser = argparse.ArgumentParser()
    parser.add_argument("--users", type=int, default=20)
    parser.add_argument("--per-user", type=int, default=30)
    args = parser.parse_args()
    for item in verify():
        cost = item["cost"] * args.users * args.per_user / item["paid"]
        print(item["name"], f"USD {cost:.4f} / month")
