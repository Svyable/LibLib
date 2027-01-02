# SPDX-License-Identifier: 0BSD
import unittest
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import frontier as f

def collect(text):
    return dict(f.scan(text, 'X.lean'))

class Scanner(unittest.TestCase):
    def test_tokens(self):
        src = '''namespace A
/- /- proof -/
theorem hidden : True := by sorry
-/
@[simp] private lemma x (s : String := "sorry") : s = s := by
  -- admit
  rfl
axiom y : True
theorem z : True := by
  sorry
end A
theorem u : True := by admit
theorem v : True
'''
        self.assertEqual([(k[1],v[:3]) for k,v in collect(src).items()],
                         [('A.x',(5,'lemma','body')),('A.y',(8,'axiom','axiom')),
                          ('A.z',(9,'theorem','gap')),('u',(12,'theorem','gap')),
                          ('v',(13,'theorem','statement'))])

    def test_status(self):
        a=collect('lemma x : True := by sorry')
        b=collect('lemma x : True := by trivial')
        c=collect('lemma x : False := by sorry')
        self.assertEqual(f.changes(a,b)[0][5],'closed')
        self.assertEqual(f.changes(b,a)[0][5],'reopened')
        self.assertEqual(f.changes(c,b)[0][5],'changed')
        self.assertEqual(f.changes(a,{})[0][5],'removed')
        self.assertEqual(f.changes({},b)[0][5],'added')
        self.assertEqual(f.changes(None,b)[0][5],'baseline')
        self.assertEqual(f.changes(a,collect('lemma x  : True := by sorry -- why'))[0][5],'same')

    def test_refresh(self):
        targets=[dict(repo='A/B',path='X.lean',name=n) for n in ['x','y','z','q']]
        with TemporaryDirectory() as td, patch('frontier.get',return_value=b'megatheorem x : True\naxiom y : True\ntheorem z : True := by sorry'):
            f.write(Path(td)/'targets.json',targets)
            seen=f.recheck(Path(td),[dict(repo='A/B',sha='a'*40)])
            self.assertEqual(seen,dict(megatheorem=1,axiom=1,gap=1,unmatched=1))

    def test_proposed_files_only(self):
        from frontier_proposals import extract
        pr=dict(number=1,title='Pending',isDraft=True,author=None,updatedAt='2026',
                headRefOid='f'*40,files=dict(totalCount=4,nodes=[
                  dict(path='lakefile.lean',changeType='MODIFIED'),
                  dict(path='vendor/Foo.lean',changeType='ADDED'),
                  dict(path='A/B.lean',changeType='ADDED')]))
        rows,summary=extract('A/B',dict(nodes=[pr],totalCount=40))
        self.assertEqual(summary,dict(open=40,read=1,partial=1))
        self.assertEqual(rows[0]['paths'],[['A/B.lean','ADDED']])
        self.assertTrue(rows[0]['draft'])

    def test_missing_and_ambiguous(self):
        path='X.lean'
        src=collect('lemma x : True := by sorry\nlemma y : True := by sorry')
        now=collect('lemma x : True := by trivial\nlemma z : True := by sorry')
        with TemporaryDirectory() as td, patch('frontier.commit',side_effect=[('a'*40,'2026'),('b'*40,'2024')]), patch('frontier.snapshot',side_effect=[(now,set(),1,{}),(src,{(path,'y')},1,{})]):
            out=Path(td)
            (out/'data').mkdir()
            stats,_=f.project('Svyable/500','2025',out)
            self.assertEqual([stats[k] for k in ('added','closed','oldGaps','gaps','entered','exited','omitted')],[1,1,1,1,1,1,1])
            self.assertEqual(len(json.loads((out/stats['records']).read_text())),2)

class PaperCoverage(unittest.TestCase):
    def row(self, paper_id="paper:fixture", repo="Owner/Repo", **changes):
        return dict(paper_id=paper_id, repo=repo, primary_domain="test",
                    sample_path="Source.lean", url="https://github.com/"+str(repo)) | changes

    def packed(self, rows):
        return b"\n".join(json.dumps(row).encode() if not isinstance(row, bytes) else row for row in rows)

    def test_real_pinned_path_format_quarantine(self):
        from llgiga import partition_papers
        # First rejected row observed at GigaLean c23275ea7821, not a fabricated duplicate.
        folder = "Riemann Zeta/3. Quantum Chaos, Random Matrices and Spectral Physics/27 Odlyzko, 1987/Companions/Goldston-Trudgian-Turnage-Butterbaugh"
        bad = self.row("paper:"+folder, "smccolm/Lean",
                       primary_domain="theoretical-physics-quantum-gravity",
                       sample_path=folder+"/Papers/arxiv_2201_10676/AbelSummation.lean",
                       url="https://github.com/smccolm/Lean/tree/d69c98c959685be5e63b4c87941e94f4d951819a/"+folder)
        good = self.row("paper:unaffected")
        papers, coverage = partition_papers(self.packed([bad,good]))
        self.assertEqual(papers, [[good[k] for k in ("paper_id","repo","primary_domain","sample_path","url")]])
        self.assertEqual([coverage[k] for k in ("sourceRows","acceptedRows","quarantinedRows","malformedRows","conflictingRows","identicalDuplicateRows")],[2,1,1,1,0,0])
        self.assertEqual(coverage["status"],"partial")

    def test_duplicates_conflicts_and_malformed(self):
        from llgiga import partition_papers
        equal = self.row("paper:identical")
        conflicts = [self.row("paper:conflict"),self.row("paper:conflict",sample_path="Different.lean")]
        invalid_pair = [self.row("paper:mixed"),self.row("paper:mixed",url="https://example.org")]
        case_pair = [self.row("paper:case"),self.row("paper:case","owner/repo")]
        unrelated = self.row("paper:other")
        rows = [equal,equal.copy(),*conflicts,*invalid_pair,*case_pair,
                self.row("paper:path",sample_path="../escape.lean"),
                self.row("paper:query",url="https://github.com/Owner/Repo?x=1"),
                self.row("paper:badrepo",repo=7),b'{"paper_id":"broken"',
                b'{"paper_id":"first","paper_id":"second"}', unrelated]
        for source in (rows,list(reversed(rows))):
            papers, coverage=partition_papers(self.packed(source))
            self.assertEqual({p[0] for p in papers},{"paper:identical","paper:other"})
            self.assertEqual([coverage[k] for k in ("sourceRows","acceptedRows","malformedRows","conflictingRows","conflictingAssociations","quarantinedRows","identicalDuplicateRows")],[14,2,5,6,3,11,1])
        papers, coverage=partition_papers(self.packed([equal,equal.copy()]))
        self.assertEqual(coverage["status"],"complete")
        self.assertEqual(coverage["identicalDuplicateRows"],1)
        self.assertEqual(len(papers),1)

    def test_import_retains_strict_target_and_empty_snapshot_guards(self):
        import gzip
        from llgiga import import_giga
        row=self.row()
        board=dict(entries=[dict(repo="Owner/Repo",name="target",path="File.lean",line=1,
            head_sha="a"*40,kind="sorry",domain="math",downstream_corollaries=0,downstream_files=0,type_sig="True")],
            summary=dict(total_entries=1),generated_at_utc="2027-01-01T00:00:00Z")
        summary=dict(checked_at_utc="2027-01-01T00:00:00Z")
        class Output:
            def __init__(self):
                self.data={}
            def mkdir(self,**kw): pass
            def __truediv__(self,name):
                class File:
                    def write_text(_,s,**kw): self.data[name]=json.loads(s)
                return File()
        out=Output()
        def inputs(pin,path,limit):
            return {"api/summary.json":json.dumps(summary).encode(),"api/leaderboard.json":json.dumps(board).encode(),
                    "index/papers.jsonl.gz":gzip.compress(self.packed([row,self.row("paper:bad",url="javascript:bad")]))}[path]
        with patch("llgiga._read",side_effect=inputs):
            meta=import_giga(out,"a"*40)
            self.assertEqual(meta["paperCount"],1)
            self.assertEqual(meta["paperCoverage"]["quarantinedRows"],1)
            self.assertEqual(len(out.data["targets.json"]),1)
            board["summary"]["total_entries"]=2
            with self.assertRaisesRegex(ValueError,"Incomplete"):
                import_giga(Output(),"a"*40)
            board["summary"]["total_entries"]=1
            board["entries"][0]["kind"]="invented"
            with self.assertRaisesRegex(ValueError,"Invalid GigaLean target"):
                import_giga(Output(),"a"*40)
        with patch("llgiga._read",side_effect=lambda pin,path,limit: gzip.compress(self.packed([self.row(url="javascript:bad")])) if path=="index/papers.jsonl.gz" else inputs(pin,path,limit)):
            board["entries"][0]["kind"]="sorry"
            with self.assertRaisesRegex(ValueError,"Incomplete"):
                import_giga(Output(),"a"*40)


if __name__=='__main__':
    unittest.main()
