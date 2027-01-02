# SPDX-License-Identifier: 0BSD
"""Pinned GigaLean metadata. Paper links and ranked targets are discovery signals."""
import gzip
import io
import json
import re
import urllib.request
from datetime import datetime
from pathlib import Path

_SHA = r"[0-9a-f]{40}(?:[0-9a-f]{24})?"
_TARGET = "repo name path line head_sha kind domain downstream_corollaries downstream_files type_sig".split()


class _Direct(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("Unexpected redirect from pinned GigaLean source")


def _read(pin, path, limit):
    url = f"https://raw.githubusercontent.com/ricfulop/mit-cba-gigalean/{pin}/{path}"
    with urllib.request.build_opener(_Direct).open(url, timeout=60) as response:
        body = response.read(limit + 1)
    if len(body) > limit:
        raise ValueError(f"GigaLean input too large: {path}")
    return body


def _safe(path):
    return all(s not in {"", ".", ".."} for s in path.split("/")) and not re.search(
        r"[\\%?#\x00-\x1f\x7f]", path
    )


def _repo(repo):
    return re.fullmatch(r"[\w-]+/[\w.-]+", repo, re.ASCII) and _safe(repo)


def _paper_link(row):
    """Validate exactly the five fields published in the discovery projection."""
    if not all(isinstance(s, str) and s for s in row):
        return False
    pid, repo, _, path, url = row
    base = "https://github.com/" + repo
    return bool(_repo(repo) and _safe(path) and (
        url == base or (url.startswith(base + "/")
            and _safe(url[len(base) + 1:])
            and re.fullmatch(rf"(?:blob|tree)/{_SHA}(?:/[\w.+/-]+)?", url[len(base) + 1:]))))


class _DuplicateField(ValueError):
    pass


def _unique_fields(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise _DuplicateField("Duplicate JSON field")
        result[key] = value
    return result


def partition_papers(raw):
    """Quarantine unusable associations; do not pick a winner among conflicts.

    Equality is exact across the five fields actually published, including URL,
    sample path, domain and original repo spelling. Unused upstream metadata
    is not projected and does not participate in discovery-link equality.
    """
    groups = {}
    malformed = conflicts = duplicates = conflicting_associations = 0
    examples = []
    source_rows = 0

    def note(number, reason):
        if len(examples) < 20:
            examples.append({"line": number, "reason": reason})

    fields = ("paper_id", "repo", "primary_domain", "sample_path", "url")
    for number, line in enumerate(raw.splitlines(), 1):
        source_rows += 1
        try:
            x = json.loads(line, object_pairs_hook=_unique_fields)
        except (json.JSONDecodeError, UnicodeDecodeError, _DuplicateField):
            malformed += 1
            note(number, "invalid-json")
            continue
        if not isinstance(x, dict):
            malformed += 1
            note(number, "invalid-record")
            continue
        row = [x.get(k) for k in fields]
        pid, repo = row[:2]
        if not (isinstance(pid, str) and pid and isinstance(repo, str) and _repo(repo)):
            malformed += 1
            note(number, "invalid-association-key")
            continue
        # Even an invalid link in an otherwise identifiable association can
        # conflict with a valid link. Group before accepting either one.
        groups.setdefault((pid, repo.casefold()), []).append((number, row))
    papers = []
    for entries in groups.values():
        first = entries[0][1]
        if any(row != first for _, row in entries):
            conflicts += len(entries)
            conflicting_associations += 1
            for number, _ in entries:
                note(number, "conflicting-association")
        elif not _paper_link(first):
            malformed += len(entries)
            for number, _ in entries:
                note(number, "invalid-link-or-field")
        else:
            papers.append(first)
            duplicates += len(entries) - 1
    quarantined = malformed + conflicts
    assert source_rows == len(papers) + quarantined + duplicates
    coverage = dict(status="partial" if quarantined else "complete",
                    sourceRows=source_rows, acceptedRows=len(papers),
                    quarantinedRows=quarantined, malformedRows=malformed,
                    conflictingRows=conflicts, conflictingAssociations=conflicting_associations,
                    identicalDuplicateRows=duplicates, quarantineExamples=examples)
    return papers, coverage


def import_giga(out: Path, pin: str) -> dict:
    """Keep one association per paper ID and project. Preserve both source dates."""
    if not re.fullmatch(_SHA, pin):
        raise ValueError("GigaLean requires a full revision")
    summary = json.loads(_read(pin, "api/summary.json", 2 << 20))
    board = json.loads(_read(pin, "api/leaderboard.json", 16 << 20))
    packed = _read(pin, "index/papers.jsonl.gz", 16 << 20)
    limit = 64 << 20
    with gzip.GzipFile(fileobj=io.BytesIO(packed)) as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("GigaLean paper index too large")
    papers, paper_coverage = partition_papers(raw)
    targets = []
    for x in board["entries"]:
        row = {k: x[k] for k in _TARGET}
        if (not _repo(row["repo"]) or not re.fullmatch(_SHA, row["head_sha"])
                or not _safe(row["path"]) or not row["path"].endswith(".lean")
                or row["kind"] not in {"megatheorem", "sorry", "axiom"}
                or not all(isinstance(row[k], str) for k in ("domain", "type_sig", "name"))
                or any(type(row[k]) is not int or row[k] < 0 for k in
                       ("line", "downstream_corollaries", "downstream_files")) or not row["line"]):
            raise ValueError("Invalid GigaLean target")
        targets.append(row)
    if not papers or not targets or len(targets) != board["summary"]["total_entries"]:
        raise ValueError("Incomplete GigaLean snapshot")
    for date in (summary["checked_at_utc"], board["generated_at_utc"]):
        if datetime.fromisoformat(date).tzinfo is None:
            raise ValueError("Missing GigaLean time zone")
    out.mkdir(exist_ok=True, parents=True)
    for name, data in (("papers", papers), ("targets", targets)):
        (out / f"{name}.json").write_text(
            json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return dict(paperCount=len(papers), targetCount=len(targets),
                targetAt=board["generated_at_utc"], paperAt=summary["checked_at_utc"],
                paperIDs=len({row[0] for row in papers}), paperCoverage=paper_coverage)
