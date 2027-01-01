import re,sys
from pathlib import Path
from audit import require,negative,audit
text=Path(sys.argv[1]).read_text()
names=set(re.findall(r'^theorem (\w+)',Path('Coverage.lean').read_text(),re.M))
for name in names:
    match=re.findall(r"^'Coverage\."+name+r"' (?:does not depend on any axioms|depends on axioms: \[([^\]]*)\])$",text,re.M)
    require(len(match)==1 and set(filter(None,match[0].split(', '))) <= {'propext','Quot.sound','Classical.choice'},name)
require(len(names)==8,'unexpected theorem inventory')
rows=[b'common',b'left',b'right']
a={0:rows[0],1:rows[1]}
b={0:rows[0],2:rows[2]}
plans=[list(a),list(b)]
req=['a','b']
require(audit(rows,plans,[a,b],req,req)==b''.join(rows),'round trip')
negative('shadow',rows,plans,[a,b|{0:b'changed'}],req,req)
negative('omission',rows,plans,[a],req,req)
negative('obligation',rows,plans,[a,b],req,['a','a'])
negative('gap',rows,[[0,1],[0]],[a,{0:rows[0]}],req,req)
