import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from guard import Guard, LIMIT, RATES, ceiling, payload


def group(i, n=20):
    body = {"input": [{"role": "developer", "content": str(i) + "x" * n},
                      {"role": "user", "content": [{"type": "input_text", "text": "test"}]}],
            "text": {"format": {"type": "json_schema"}}}
    return {m: payload(body, m, 4096) for m in RATES}


class TestGuard(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.db = Path(directory.name) / "sample.db"
        self.g = Guard(self.db)

    def test_atomic(self):
        def reserve(i):
            try:
                self.g.reserve(str(i), group(i, 35000))
                return sum(map(ceiling, group(i, 35000).values()))
            except OverflowError:
                return 0
        with ThreadPoolExecutor(8) as pool:
            costs = list(pool.map(reserve, range(20)))
        self.assertIn(0, costs)
        self.assertEqual(sum(costs), self.g.total())
        self.assertLessEqual(sum(costs), LIMIT)

    def test_crash(self):
        self.g.reserve("A", group(1))
        a = next(iter(group(1).values()))
        old = self.g.total()
        self.g.claim(a)
        recovered = Guard(self.db)
        with self.assertRaises(ValueError):
            recovered.claim(a)
        with self.assertRaises(sqlite3.IntegrityError):
            recovered.reserve("A", group(2))
        with self.assertRaises(sqlite3.IntegrityError):
            recovered.reserve("B", group(1))
        with self.assertRaises(KeyError):
            recovered.settle(a, {})
        self.assertEqual(old, recovered.total())

    def test_usage(self):
        self.g.reserve("A", group(1))
        a = next(iter(group(1).values()))
        self.g.claim(a)
        usage = dict(input_tokens=100, output_tokens=20, total_tokens=121,
                     input_tokens_details=dict(cached_tokens=40),
                     output_tokens_details=dict(reasoning_tokens=10))
        o = dict(model=next(iter(RATES)), status="completed", service_tier="default", usage=usage)
        with self.assertRaises(ValueError):
            self.g.settle(a, o)
        usage["total_tokens"] = 120
        old = self.g.total()
        self.assertEqual(self.g.settle(a, o)["highNano"], 165000)
        self.assertEqual(self.g.total(), old - ceiling(a) + 165000)
        with self.assertRaises(ValueError):
            self.g.settle(a, o)

    def test_bounds(self):
        with self.assertRaises(ValueError):
            group(1, 40000)
        with self.assertRaises(ValueError):
            self.g.reserve("A", {})
        with self.assertRaises(ValueError):
            self.g.claim(b"{}")


if __name__ == "__main__":
    unittest.main()
