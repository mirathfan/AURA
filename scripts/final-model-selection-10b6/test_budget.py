"""Offline. Uses short-lived databases and no credentials."""
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from evaluate import Ledger, digest, LIMIT, plan

class BudgetTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)/'ledger';self.guard=Ledger(self.path)
        self.rows=[(g,a,digest(f'{g}-{a}'.encode()),n) for g,r in enumerate(plan()['rows']) for a,n in enumerate(r['maxNano'])]
    def test_all_or_nothing(self):
        rows=self.rows[:];g,a,h,n=rows[0];rows[0]=(g,a,h,LIMIT)
        with self.assertRaises(OverflowError):self.guard.reserve_all(rows)
        self.guard.reserve_all(self.rows)
        with self.assertRaises(sqlite3.IntegrityError):Ledger(self.path).reserve_all(self.rows)
    def test_concurrent_claim(self):
        self.guard.reserve_all(self.rows)
        def claim(_):
            try:Ledger(self.path).claim(2,0,b'2-0');return 1
            except ValueError:return 0
        with ThreadPoolExecutor(8) as pool:self.assertEqual(sum(pool.map(claim,range(12))),1)
        with self.guard.tx() as c:
            self.assertEqual(c.execute('select sum(held) from attempts').fetchone()[0],sum(x[3]for x in self.rows))
    def test_shape_and_unknown_body(self):
        with self.assertRaises(ValueError):self.guard.reserve_all(self.rows[:-1])
        self.guard.reserve_all(self.rows)
        with self.assertRaises(ValueError):self.guard.claim(2,0,b'unfrozen')
if __name__=='__main__':unittest.main()
