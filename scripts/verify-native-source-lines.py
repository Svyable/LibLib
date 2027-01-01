# SPDX-License-Identifier: 0BSD
"""Independent streaming source-line and byte checks; not a Lean parser/kernel receipt."""
import collections
import gzip
import hashlib
import json
import pathlib
import sys
import subprocess
import os

ROOT = pathlib.Path(__file__).resolve().parent.parent / "docs"
source = pathlib.Path(sys.argv[1])
pins = []
for name in ["lean-native-source-pins.json", "lean-native-source-pins-2.json"]:
    pins.extend(json.loads((ROOT / "recon" / name).read_text())["projects"])
bundle = json.loads((ROOT / "search/native-declarations.json").read_text())
assert len(pins) == len(bundle["projects"])
total_files = total_locations = 0
for pin, p in zip(pins, bundle["projects"]):
    assert (pin["repo"], pin["head"]) == (p["repo"], p["head"])
    data = json.loads(gzip.decompress((ROOT / "search" / p["file"]).read_bytes()))
    by_path = collections.defaultdict(list)
    seen = set()
    for name, kind, i, line in data["rows"]:
        path = data["paths"][i]
        key = (path, line, name, kind)
        assert key not in seen, key
        seen.add(key)
        by_path[path].append((line, name, kind))
    checkout = source / pin["root"]
    if pin.get("selection") and (checkout / ".git").exists():
        def git(*args):
            return subprocess.check_output(["git", "-C", str(checkout), *args],
                                           env={**os.environ, "GIT_NO_LAZY_FETCH": "1"})
        assert git("rev-parse", "HEAD").decode().strip() == pin["head"]
        assert git("rev-parse", "HEAD^{tree}").decode().strip() == pin["tree"]
        observed = []
        for row in git("ls-tree", "-r", "-z", pin["head"]).split(b"\0"):
            if not row:
                continue
            meta, path = row.decode("utf-8").split("\t", 1)
            mode, kind, sha = meta.split()
            selected = (path.startswith(("core/", "results/")) if pin["root"] == "Graph-Pebbling"
                        else path == pin["root"] + ".lean" or path.startswith(pin["root"] + "/"))
            if kind == "blob" and path.endswith(".lean") and selected:
                observed.append({"path": path, "sha": sha, "size": (checkout / path).stat().st_size})
        assert observed == pin["files"], pin["repo"]
        print(pin["repo"], "complete selected Git tree and revision independently matched")
    source_blobs = set()
    header_blobs = set()
    for entry in [*pin["files"], pin["license"]]:
        src = (source / pin["root"] / entry["path"]).read_bytes()
        expected = hashlib.sha1(b"blob " + str(len(src)).encode() + b"\0" + src).hexdigest()
        assert expected == entry["sha"], entry["path"]
        if "size" not in entry:
            continue
        assert len(src) == entry["size"]
        source_blobs.add(expected)
        lines = src.decode("utf-8").splitlines()
        for line, name, kind in by_path.pop(entry["path"], []):
            text = lines[line - 1]
            assert kind in text and name in text, (p["repo"], entry["path"], line, text)
            header_blobs.add((expected, line, name, kind))
    assert not by_path, by_path.keys()
    assert len(seen) == p["count"] and len(pin["files"]) == p["sourceFiles"]
    if pin.get("selection"):
        assert len(source_blobs) == p["distinctSourceBlobs"]
        assert len(header_blobs) == p["uniqueBlobHeaderLocations"]
    total_files += len(pin["files"])
    total_locations += len(seen)
    print(p["repo"], len(pin["files"]), "files;", len(seen), "source locations;", len(header_blobs), "blob/line/name/kind keys")
assert total_locations == bundle["count"]
print(total_files, "pinned Lean files;", total_locations, "unique source-line/name/kind locations verified")
