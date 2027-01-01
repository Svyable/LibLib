<!-- SPDX-License-Identifier: CC0-1.0 -->
# Pinned Lean source scan

[Public metadata](source-scan.json) covers all 95 projects with eligible Lean files in the December 30, 2026 inventory for GitHub account 129682319 at 14:22 UTC. The inventory inspected 172 public, non-fork, non-archived repositories. This is a fixed sample. The [live profile](https://svyable.github.io/LibLib/profiles/?id=129682319) can advance independently. The scan adds no personal credit, proof count or PR rank.

| Counting unit | Units | theorem | lemma | def | abbrev |
|---|---:|---:|---:|---:|---:|
| All repository paths | 4,135 | 40,127 | 5,094 | 14,735 | 576 |
| Distinct Git object IDs | 4,059 | 38,990 | 4,332 | 14,306 | 558 |
| Distinct file contents | 4,002 | 38,652 | 4,258 | 14,215 | 558 |

**Why the last two counts differ.** Git repositories can use different object formats. In this sample, erdos-514 and erdos-514-ii-palomar share 57 byte-identical files under different Git IDs. Across all projects, 88 distinct file contents appear in multiple repositories. The scanner hashes unmodified file bytes with SHA-256 to compare across Git formats. The JSON exposes every cross-project match in `contentOverlaps` and exact Git ID matches in `overlaps`. The `raw`, `distinct` and `byteDistinct` fields correspond to the three rows above.

**What the counts mean.** These are textual occurrences of four named Lean command headers. The [scanner](../../scripts/profile-source-scan.py) uses the [scientific frontier lexer](../../scripts/frontier.py) to mask line comments, nested block comments and string literals. It recognizes a leading command and the first name on the same line, including common modifiers and attributes. The 255 source links show the first match of each kind per project in sorted path order. Names use their local spelling. Example links include [a theorem](https://github.com/Svyable/500/blob/02cfca72677f55d634b693cee69323368350ea52/novel/007-abc-wronskian/WronskianFlip.lean#L65) and [a definition](https://github.com/Svyable/500/blob/02cfca72677f55d634b693cee69323368350ea52/novel/007-abc-wronskian/WronskianSqueeze.lean#L55).

Split headers, unusual identifiers, custom syntax and generated declarations can escape this scan. Syntax quotations, tests and unfinished proofs can be included. Different files can contain the same statement or adapted text. Matching files establish shared bytes only. This procedure cannot determine authorship, originality, proof validity or adoption. It never loads or executes the indexed projects. Source licenses remain with the respective projects.

## Replay

The generator checks the paths and blob IDs against the public profile inventory when building a fresh snapshot. Each recorded SHA is a commit. Replay derives the sorted path and blob pairs again at those commits and checks the entire JSON byte for byte, including a digest of the input manifest. Only regular `.lean` files qualify. Symlinks, submodules, Lake configuration and common vendor, dependency and build directories are excluded using the [inventory rules](../../scripts/profile-inventory.mjs).

Run from the LibLib root with Python 3.11+ and Git supporting SHA-1 and SHA-256. The first command tests the checked-in data offline. The explicit fetch step populates a new directory with public bare Git objects. The final command reuses that cache offline.

```sh
python3 scripts/test_profile_source_scan.py
cache=$(mktemp -d)
python3 scripts/profile-source-scan.py "$cache" --fetch
python3 scripts/profile-source-scan.py "$cache"
```

For a proposed refresh, supply a downloaded complete profile via `--profile /path/to/svyable.json` and capture stdout. Use a new cache for new commits. Review changed pins, coverage and byte totals before updating the fixture and its test digest.
