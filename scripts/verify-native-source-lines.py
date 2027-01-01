# SPDX-License-Identifier: 0BSD
"""Independent source-line and source-byte check; not a Lean parser/kernel receipt."""
import gzip
import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "docs"
source = pathlib.Path(sys.argv[1])
pins = json.loads((ROOT / "recon/lean-native-source-pins.json").read_text())
bundle = json.loads((ROOT / "search/native-declarations.json").read_text())
seen = set()
paths = {}
for pin in pins["projects"]:
    for entry in [*pin["files"], pin["license"]]:
        src = (source / pin["root"] / entry["path"]).read_bytes()
        expected = hashlib.sha1(b"blob " + str(len(src)).encode() + b"\0" + src).hexdigest()
        assert expected == entry["sha"], entry["path"]
        if "size" in entry:
            assert len(src) == entry["size"]
            paths[(pin["repo"], pin["head"], entry["path"])] = src.decode("utf-8").splitlines()
for p in bundle["projects"]:
    data = json.loads(gzip.decompress((ROOT / "search" / p["file"]).read_bytes()))
    for name, kind, i, line in data["rows"]:
        path = data["paths"][i]
        text = paths[(p["repo"], p["head"], path)][line - 1]
        assert kind in text and name in text, (p["repo"], path, line, text)
        key = (p["repo"], p["head"], path, line, name, kind)
        assert key not in seen, key
        seen.add(key)
assert len(seen) == bundle["count"]
print(len(paths), "pinned Lean files;", len(seen), "unique source-line/name/kind locations verified")
