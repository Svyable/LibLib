# SPDX-License-Identifier: 0BSD
import importlib.util
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location("verify_law", Path(__file__).with_name("verify-lean-search-law-disk.py"))
V = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(V)


class ExternalReplay(unittest.TestCase):
    def test_first_ordinal_cross_shard_and_same_name_locations(self):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            src, ordered_key, earliest, ordinal = [work/n for n in ("src", "key", "earliest", "ordinal")]
            # Source encounter order: within-shard duplicate, cross-shard duplicate,
            # same name with distinct kind/location and binary-distinct Unicode names.
            a = ("a", "theorem", "X.lean", 1)
            rows = [(a,1,1,1), (a,2,1,2), (("é","def","X.lean",1),3,1,3),
                    (a,4,2,1), (("e\u0301","def","X.lean",1),5,2,2),
                    (("a","def","X.lean",1),6,2,3), (a,7,2,4)]
            src.write_bytes(b"".join(V.json_key(t)+f"\t{o:012d}\t{s}\t{r}\n".encode()
                                     for t,o,s,r in rows))
            V.external_sort(src, ordered_key, work, ["-k1,1","-k2,2"])
            wanted = {"uniqueRows": 4, "sourceReceipts": [
                {"uniqueAdded":2,"withinShardDuplicates":1,"crossShardDuplicates":0},
                {"uniqueAdded":2,"withinShardDuplicates":0,"crossShardDuplicates":2}]}
            self.assertEqual(V.select_earliest(ordered_key, earliest, wanted), wanted["sourceReceipts"])
            V.external_sort(earliest, ordinal, work, ["-k1,1"])
            kept = [int(line.split(b"\t",1)[0]) for line in ordinal.read_bytes().splitlines()]
            self.assertEqual(kept,[1,3,5,6])
            bad = {"uniqueRows":5,"sourceReceipts":wanted["sourceReceipts"]}
            with self.assertRaises(ValueError):
                V.select_earliest(ordered_key, earliest, bad)


if __name__ == "__main__":
    unittest.main()
