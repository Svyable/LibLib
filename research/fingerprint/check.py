#!/usr/bin/env python3
"""Canonical-hash checker for *our own* fixed core Lean fixtures only.
The Lean preimages are not published. Never point this script at untrusted source."""
import hashlib,json,sys
from pathlib import Path

ALGORITHM="lean-elaborated-expr-sha256-v1"
NAMES=["alphaA","alphaB","proofAlias","explicitBinder","natIdentity","intCastIdentity",
       "localLet","renamedLet","integerZero","integerOne","naturalZero"]

def require(ok,reason):
    if not ok: raise ValueError(reason)

def canonical(value):
    # Arrays, strings, nonnegative integer literals only in the encoding.
    stack=[value]
    while stack:
        item=stack.pop()
        if isinstance(item,list): stack.extend(item)
        elif not (isinstance(item,str) or type(item) is int and item>=0):
            raise ValueError("Unexpected canonical expression value")
    return json.dumps(value,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode("utf-8")

def digest(value,kind):
    require(isinstance(value,list) and len(value)==4 and value[:2]==[ALGORITHM,kind]
            and type(value[2]) is int and value[2]>=0 and isinstance(value[3],list),"Wrong encoding envelope")
    return hashlib.sha256(canonical(value)).hexdigest()

def parse(text):
    rows={}
    for line in text.splitlines():
        if not line.startswith("LIBLIB_FINGERPRINT "): continue
        n,ty,pr=json.loads(line.removeprefix("LIBLIB_FINGERPRINT "))
        require(n.startswith("FingerprintFixtures."),"Unreviewed fixture")
        n=n.removeprefix("FingerprintFixtures.")
        require(n in NAMES and n not in rows,"Missing/duplicate/unexpected fixture name")
        rows[n]=(digest(ty,"type"),digest(pr,"proof"))
    require(set(rows)==set(NAMES),"Incomplete fixture inventory")
    return rows

def verify(rows):
    require(rows["alphaA"]==rows["alphaB"],"Binder and universe renaming must preserve both hashes")
    require(rows["alphaA"][0]==rows["proofAlias"][0] and rows["alphaA"][1]!=rows["proofAlias"][1],
            "Same type, distinct proof reference")
    require(rows["alphaA"][0]!=rows["explicitBinder"][0],"Binder kinds were erased")
    require(rows["natIdentity"][0]!=rows["intCastIdentity"][0],"Cast or type identity erased")
    require(rows["localLet"]==rows["renamedLet"],"Let binder renaming changed the encoding")
    require(len({rows[n][0] for n in ["integerZero","integerOne","naturalZero"]})==3,
            "Literal value or constant identity erased")

def selftest():
    # Synthetic serialization/negative controls, not outputs of Lean.
    ty=[ALGORITHM,"type",0,["const",["str",["anon"],"Nat"],[]]]
    pr=[ALGORITHM,"proof",0,["const",["str",["anon"],"Nat"],[]]]
    require(digest(ty,"type")!=digest(pr,"proof"),"Domain separation")
    require(canonical(["str",["anon"],"a.b"])!=canonical(["str",["str",["anon"],"a"],"b"]),
            "Name components collapsed")
    require(canonical(["num",["anon"],1])!=canonical(["str",["anon"],"1"]),
            "Numeric and string name components collapsed")
    for wrong in [[ALGORITHM,"proof",0,ty[3]],[ALGORITHM,"type",0,{"key":"value"}]]:
        try: digest(wrong,"type")
        except ValueError: pass
        else: raise ValueError("Malformed envelope accepted")
    print("PASS synthetic canonical serialization controls (not Lean)")

if len(sys.argv)==2 and sys.argv[1]=="--self-test":
    selftest()
else:
    require(len(sys.argv)==2,"Expected trusted fixture log path")
    rows=parse(Path(sys.argv[1]).read_text())
    verify(rows)
    for n in NAMES:
        print(n,*rows[n])
    print("PASS 11 core theorem fingerprint rows; no preimages exported")
