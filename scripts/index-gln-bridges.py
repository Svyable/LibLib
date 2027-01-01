#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Reconcile Sutherland's published GLₙ sources and logs without fetching proof exports."""

import argparse, hashlib, json, re, tempfile, tomllib
from pathlib import Path
from urllib.request import urlopen
from bs4 import BeautifulSoup

BASE = "https://math.mit.edu/~drew/gln/bridges/"
COMMIT = "2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474"
UPSTREAM = f"https://raw.githubusercontent.com/constantterm/gln/{COMMIT}/Challenge.lean"
INDEX = Path(__file__).resolve().parents[1] / "docs/bridges/gln.json"
AXIOMS = ["propext", "Classical.choice", "Quot.sound"]
JUDGES = [
    "challenge-export",
    "comparator",
    "con-leche-compare",
    "con-ron-compare",
    "lean-paranoid",
    "nanoda",
    "con-leche-v4.37",
    "con-ron-v4.37",
]
ROUNDS = {"BridgesPCurvature": 24, "BridgesLanglands": 24, "BridgesFurther": 28}
REPORTS = [
    "record/build-bridges/build-30dec/bridges-axioms.txt",
    "record/build-bridges/export2-31dec/bridges2-axioms.txt",
    "record/build-bridges/export3-31dec/bridges3-axioms.txt",
]
TOPICS = {
    "p-curvature": "Grothendieck · p-curvature",
    "fontaine-mazur": "Fontaine–Mazur",
    "hasse-weil-galois": "Hasse–Weil · Galois representations",
    "eigenvalue-one-quarter": "Maass forms · eigenvalue ¼",
    "selberg": "Selberg",
    "ramanujan-petersson": "Ramanujan–Petersson",
    "ramanujan-tau": "Ramanujan τ & Mordell",
    "delta": "Ramanujan Δ · L-function",
    "strong-artin": "Strong Artin · even 2D representations",
    "abelian-varieties": "Hasse–Weil · abelian varieties",
    "varieties": "Hasse–Weil · smooth projective varieties",
    "section-conjecture": "Grothendieck · section conjecture",
    "newforms": "Classical newforms",
    "faltings": "Faltings · abelian varieties",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def strip_comments(text):
    depth = 0
    out = []
    for x in re.split(r"(/-|-\/)", text):
        if x == "/-":
            depth += 1
        elif x == "-/":
            depth -= 1
        elif depth == 0:
            out.append(x)
        assert depth >= 0
    assert depth == 0
    return "".join(out)


def treehash(files):
    return sha(
        "".join(sha(data) + "  ./" + name + "\n" for name, data in sorted(files.items())).encode()
    )


def build(cache, editorial):
    hashes = {}

    def read(path):
        assert re.fullmatch(r"[\w./-]+", path) and ".." not in path and not path.startswith("/"), path
        dest = cache / path
        if not dest.is_file():
            dest.parent.mkdir(parents=True, exist_ok=True)
            with urlopen(UPSTREAM if path == "Challenge.lean" else BASE + path, timeout=50) as r:
                raw = r.read(3_000_000)
            assert len(raw) < 3_000_000, path
            dest.write_bytes(raw)
        raw = dest.read_bytes()
        hashes[path] = sha(raw)
        return raw.decode()

    page = BeautifulSoup(read("index.html"), "html.parser")
    assert (
        hashes["index.html"] == "e6472796f5e58bbd6b0bf31dd7896d4cde619b1771707e7b19754fd4aa33d329"
    ), "Review new MIT release"
    assert page.find("a", href="https://github.com/constantterm/gln/tree/" + COMMIT)
    upstream = read("Challenge.lean").splitlines()
    results = {}
    for result in sorted({name for v in editorial.values() for name in v["results"]}):
        assert re.fullmatch(r"Results\.\w+", result), result
        (line,) = [i for i, t in enumerate(upstream, 1) if t.startswith("theorem " + result[8:] + " ")]
        assert "namespace Results" in upstream[line - 160 : line], result
        results[result] = line
    patch = "record/build-bridges/build-30dec/patch/patch.diff"
    assert len(re.findall("^-[^-]", read(patch), re.M)) == 5
    manifests = {}
    for size in (24, 28):
        prefix = f"record/challenge-{size}-statements/"
        manifest = read(prefix + "SHA256SUMS")
        assert manifest == read(
            "record/check-bridges" + ("2" if size == 28 else "") + "/challenge-files.sha256"
        )
        for digest, name in map(str.split, manifest.splitlines()):
            text = read(prefix + name)
            assert hashes[prefix + name] == digest, name
            if name.endswith(".lean"):
                now = read("lean/" + name)
                if text != now:
                    assert name.startswith("Statements/") and strip_comments(text) == strip_comments(
                        now
                    ), name
                    read(f"record/comment-changes/challenge-{size}-statements/{Path(name).stem}.diff")
                if name.startswith("Statements/"):
                    imports = re.findall(r"^import (\S+)", text, re.M)
                    assert imports and all(
                        x == "Mathlib" or x.startswith("Statements.") for x in imports
                    ), name
        assert read(prefix + "lean-toolchain").strip() == "leanprover/lean4:v4.34.1"
        (lib,) = tomllib.loads(read(prefix + "lakefile.toml"))["require"]
        assert lib["name"] == "mathlib" and lib["rev"] == "d13f23b723b8a846827a245b89c10fc7d3f11612"
        manifests[size] = prefix

    # Recreate the SHA256 lists of the three build rounds, retaining original comments.
    cited = set()
    for i, folder in enumerate(["bridges", "bridges2", "bridges3"]):
        root = f"record/compiled/{folder}/"
        listing = "levels.txt" if i == 2 else "modules.txt"
        modules = read(root + listing)
        files = {listing: modules.encode()}
        for module in modules.split():
            name = module.replace(".", "/") + ".lean"
            current = read("lean/" + name)
            original = current
            if name.startswith("Statements/"):
                if i < 2:
                    original = read(manifests[24] + name)
                elif (
                    "record/comment-changes/challenge-24-statements/" + Path(name).stem + ".diff"
                    in hashes
                ):
                    original = read(root + name)
                assert strip_comments(current) == strip_comments(original), name
            else:
                cited.update(re.findall(r"\bResults\.\w+\b", strip_comments(current)))
            files[name] = original.encode()
        assert treehash(files) == read(REPORTS[i].replace("axioms", "summary")).split()[-1], folder
    assert cited == set(results), cited

    tables = page.select("table")
    topics = {
        tr.a["href"][1:]: (int(tr.select("td")[1].text), tr.code.text)
        for tr in tables[0].select("tr")[1:]
    }
    assert topics.keys() == TOPICS.keys()
    digest_list = {k: h for h, k in map(str.split, read("exports/SHA256SUMS").splitlines())}
    sets, stubs = {}, {}
    for i, (key, size) in enumerate(ROUNDS.items()):
        prefix = manifests[size]
        spec = json.loads(read(prefix + key + ".json"))
        names = [
            x
            for x in read(f"record/scripts/inputs/names-{key}.txt").splitlines()
            if x.startswith("GlnBridges.")
        ]
        source = read(prefix + key + ".lean")
        pairs = re.findall(r"^theorem\s+(\w+)\s*:\s*([\w.]+)\s*:=\s*sorry\b", source, re.M)
        assert spec["challenge_module"] == key and spec["theorem_names"] == names == [
            "GlnBridges." + n for n, _ in pairs
        ]
        assert set(spec["permitted_axioms"]) == set(AXIOMS)
        for name, prop in pairs:
            assert name not in stubs
            stubs[name] = (key, "GlnStatements." + prop.removeprefix("GlnStatements."))
        matrix = tables[1].select("tr")[i + 1]
        assert matrix.a.text == key + ".lean"
        runs = {r.a.text: r for r in tables[2 + i].select("tr")[1:]}
        checks = []
        for judge, cell in zip(JUDGES, matrix.select("td")[1:], strict=True):
            run = "comparator-collect" if judge == "comparator" and i else judge
            log = runs[run].a["href"]
            raw = read(log)
            match = re.search(r"([0-9TZ:-]+) " + re.escape(key + "-" + run) + r" exit=(\d+)\s*\Z", raw)
            assert match and match[2] == runs[run].select("td")[4].text, log
            code = int(match[2])
            if code == 0:
                assert cell.span.text == "pass", log
                status = "pass"
            else:
                assert (
                    code == 2
                    and judge.startswith("con-ron")
                    and "no verdict" in cell.span.text
                    and "declined: arena: expr constructor at capacity" in raw
                ), log
                status = "no-verdict"
            checks.append(dict(check=judge, status=status, exit=code, endedAt=match[1], log=log))
        exports = {}
        for kind in ("challenge", "solution"):
            path = f"{key}-{kind}.ndjson"
            digest = [digest_list[path + ".zst"], digest_list[path]]
            link = page.find("a", href="exports/" + path + ".zst")
            assert [h.text for h in link.find_parent("tr").select("code.hash")] == digest, path
            exports[kind] = dict(compressed=digest[0], uncompressed=digest[1])
        sets[key] = dict(machine=size, checks=checks, exports=exports)

    rows = []
    for h in page.select("h4[id]"):
        name = h["id"]
        topic = h.find_previous("h3")["id"]
        key, prop = stubs.pop(name)
        stamp = h.find_next_sibling("p")
        statement, st, theorem, br = [x.text for x in stamp.select("code")]
        assert (key, statement, theorem) == (topics[topic][1], prop, "GlnBridges." + name), name
        assert [a["href"] for a in stamp.select("a")] == ["lean/" + st, "lean/" + br], name
        st_text = read(manifests[ROUNDS[key]] + st)
        br_text = read("lean/" + br)
        definitions = re.findall(r"^.*\bdef\s+" + prop.split(".")[-1] + r"\b", st_text, re.M)
        assert len(definitions) == 1, name
        (header,) = re.findall(r"^theorem\s+" + name + r"\s*:\s*([\w.]+)\s*:=", br_text, re.M)
        assert ("." + prop).endswith("." + header) and "namespace GlnBridges" in br_text, name
        assert not re.search(r"\b(sorry|admit)\b", strip_comments(br_text)), br
        paragraphs = []
        for node in h.find_next_siblings():
            if node.name in ("details", "h4", "h3"):
                break
            paragraphs.append(node.get_text())
        late = "has not itself been reviewed" in " ".join(paragraphs)
        axiom_log = REPORTS[0 if len(rows) < 11 else 1 if len(rows) < 24 else 2]
        expected = f"'{theorem}' depends on axioms: [{', '.join(AXIOMS)}]"
        assert expected in read(axiom_log).splitlines(), name
        rows.append(
            dict(
                id=name,
                title=editorial[name]["title"],
                topic=topic,
                challenge=key,
                review="unreviewed" if late else "reviewed",
                statement=prop,
                statementFile=st,
                bridgeFile=br,
                axiomLog=axiom_log,
                results=editorial[name]["results"],
            )
        )
    assert not stubs and len(rows) == len(editorial) == 52
    assert sum(r["review"] == "unreviewed" for r in rows) == 1
    for topic, (n, key) in topics.items():
        assert sum(x["topic"] == topic for x in rows) == n, topic
    return dict(
        schemaVersion=1,
        source=BASE + "index.html",
        publishedAt="2027-01-01T16:24:00Z",
        authors="Andrew V. Sutherland and collaborators",
        repository="constantterm/gln",
        commit=COMMIT,
        patch=patch,
        lean="4.34.1",
        mathlib=lib["rev"],
        axioms=AXIOMS,
        topics=TOPICS,
        results=results,
        sets=sets,
        rows=rows,
        sha256=dict(sorted(hashes.items())),
    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Assertions must be enabled")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cache", type=Path, help="local directory of public inputs, populated on a miss"
    )
    parser.add_argument(
        "--write", action="store_true", help="rebuild from the existing editorial labels"
    )
    args = parser.parse_args()
    original = json.loads(INDEX.read_text())
    labels = {r["id"]: r for r in original["rows"]}
    with tempfile.TemporaryDirectory() as temp:
        data = build(args.cache or Path(temp), labels)
    if args.write:
        INDEX.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    else:
        assert original == data, "snapshot drift"
    print(
        f"Matched {len(data['rows'])} bridges across {len(data['sets'])} challenges and {len(data['sha256'])} inputs."
    )
