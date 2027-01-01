# SPDX-License-Identifier: 0BSD
import gzip
import importlib.util
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location("law_disk", Path(__file__).with_name("lean-search-law-disk.py"))
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)


class DiskDedup(unittest.TestCase):
    def test_cross_shard_first_ordinal_and_binary_names(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            db = M.open_disk(d / "fixture.sqlite")
            try:
                a = ("a", "theorem", "X.lean", 1)
                self.assertEqual(M.insert(db, a, 1, 1, 1), "new")
                self.assertEqual(M.insert(db, a, 2, 1, 2), "within")
                self.assertEqual(M.insert(db, a, 3, 2, 1), "cross")
                self.assertEqual(M.insert(db, ("a", "def", "X.lean", 1), 4, 2, 2), "new")
                self.assertEqual(M.insert(db, ("é", "theorem", "X.lean", 1), 5, 3, 1), "new")
                self.assertEqual(M.insert(db, ("e\u0301", "theorem", "X.lean", 1), 6, 3, 2), "new")
                with self.assertRaises(sqlite3.IntegrityError):
                    M.insert(db, ("z", "theorem", "X.lean", 1), 6, 3, 3)
                db.commit()
                self.assertEqual(db.execute("SELECT ordinal,shard,source_row FROM locations "
                                            "ORDER BY ordinal").fetchall(), [(1, 1, 1), (4, 2, 2), (5, 3, 1), (6, 3, 2)])
                parts = M.encode_parts(db, d, {"repo": "fixture/repo", "head": "fixture"},
                                       row_limit=2, byte_limit=70)
                self.assertEqual(sum(p["count"] for p in parts), 4)
                self.assertTrue(all(p["rawBytes"] <= 70 for p in parts))
                flat = []
                for part in parts:
                    payload = json.loads(gzip.decompress((d / part["file"]).read_bytes()))
                    flat.extend((n, k, payload["paths"][i], l) for n, k, i, l in payload["rows"])
                self.assertEqual(flat, [a, ("a", "def", "X.lean", 1), ("é", "theorem", "X.lean", 1),
                                        ("e\u0301", "theorem", "X.lean", 1)])
                self.assertEqual(parts[0]["firstSource"], [1, 1])
                self.assertEqual(parts[-1]["lastSource"], [3, 2])
            finally:
                db.close()

    def test_validation_rejects_invalid_path_and_line(self):
        row = dict(r="fixture", n="a", k="theorem", p="A.lean", l=1)
        self.assertEqual(M.validate(row, "fixture"), ("a", "theorem", "A.lean", 1))
        for change in [{"p": "../A.lean"}, {"p": "A\\B.lean"}, {"l": True}, {"l": 0}, {"k": "bad"}]:
            with self.assertRaises(ValueError):
                M.validate({**row, **change}, "fixture")


if __name__ == "__main__":
    unittest.main()
