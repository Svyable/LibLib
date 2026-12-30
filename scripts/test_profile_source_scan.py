# SPDX-License-Identifier: 0BSD
from collections import Counter
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import hashlib
import json
import unittest
from unittest.mock import patch

spec = spec_from_file_location("scan", Path(__file__).with_name("profile-source-scan.py"))
scan = module_from_spec(spec)
spec.loader.exec_module(scan)


class SourceScan(unittest.TestCase):
    def test_header_boundaries(self):
        src = '''/- /- nested -/
theorem hidden : True := sorry
-/
@[simp] private lemma one : True := by trivial
-- lemma hidden
theorem Foo.two : True := by sorry
noncomputable def xyz := r#"
lemma hidden : True
"#
abbrev «an alias» := Nat
example : True := by trivial
axiom other : False
#check one
def _ := 0
'''
        self.assertEqual(list(scan.declarations(src)), [
            ('lemma', 'one', 4), ('theorem', 'Foo.two', 6), ('def', 'xyz', 7),
            ('abbrev', '«an alias»', 10)])

    def test_paths(self):
        self.assertTrue(scan.lean_path('Test/ABC.lean'))
        for path in ['lakefile.lean', 'pkg/Lakefile.lean', '../X.lean', 'Test/Build/X.lean',
                     '.lake/packages/A.lean', 'third-party/Out.lean', 'A.lean.md']:
            self.assertFalse(scan.lean_path(path))
        for repo in ['Svyable/../A', 'Other/A', 'Svyable/..']:
            with self.assertRaises(ValueError):
                scan.repository(None, repo, '0' * 40, False)

    def test_cross_format_and_repeated_paths(self):
        projects = [dict(repo='Svyable/X', sha='1' * 40), dict(repo='Svyable/Y', sha='2' * 64)]
        data = dict(owner=scan.OWNER, at='2026-12-30', projects=projects)
        a, b = 'a' * 40, 'b' * 64
        pin = b'theorem one : True := by trivial\n'
        def files(root, sha):
            return [['A.lean', a], ['B.lean', a]] if len(sha) == 40 else [['C.lean', b]]
        with patch.object(scan, 'repository'), patch.object(scan, 'files', files), \
                patch.object(scan, 'read_blobs', lambda root, ids: [(k, pin) for k in ids]):
            d = scan.build(data, None)
            self.assertEqual([d[k]['theorem'] for k in ['raw', 'distinct', 'byteDistinct']], [3, 2, 1])
            self.assertEqual([d['sharedBlobs'], d['sharedContents']], [0, 1])
            self.assertEqual(len(d['contentOverlaps'][0]['locations']), 3)
            projects[0].update(files=1, paths=[['X.lean', a]])
            with self.assertRaisesRegex(ValueError, 'differ'):
                scan.build(data, None)

    def test_snapshot_accounting(self):
        raw = scan.SCAN.read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(),
                         'a19907250bbb8765a7a3fd672b9d77594ebdb4bc54a43fc738550f8e8e89d861')
        d = json.loads(raw)
        repos = {p['repo']: p for p in d['projects']}
        self.assertEqual(len(repos), d['inventoryProjects'])
        self.assertEqual(sum(p['paths'] for p in repos.values()), d['paths'])
        self.assertEqual(sum(len(p['examples']) for p in repos.values()), 255)
        for kind in scan.KINDS:
            self.assertEqual(sum(p['raw'][kind] for p in repos.values()), d['raw'][kind])
            self.assertLessEqual(d['byteDistinct'][kind], d['distinct'][kind])
            self.assertLessEqual(d['distinct'][kind], d['raw'][kind])
        for repo, p in repos.items():
            for ex in p['examples']:
                base = scan.location(repo, p['sha'], ex['path'])['url']
                self.assertEqual(ex['url'], base + '#L' + str(ex['line']))
                self.assertGreater(p['distinct'][ex['kind']], 0)
        for groups, field, size in [('overlaps', 'sharedBlobs', 'blobs'),
                                    ('contentOverlaps', 'sharedContents', 'byteContents')]:
            self.assertEqual(len(d[groups]), d[field])
            degree = Counter()
            for group in d[groups]:
                members = {l['repo'] for l in group['locations']}
                self.assertGreater(len(members), 1)
                degree.update(members)
            for repo, p in repos.items():
                self.assertEqual(p[field], degree[repo])
            self.assertEqual(sum(p['blobs'] for p in repos.values()) - sum(degree.values()) + d[field], d[size])


if __name__ == '__main__':
    unittest.main()
