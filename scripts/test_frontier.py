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

if __name__=='__main__':
    unittest.main()
