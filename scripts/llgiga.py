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
    papers, targets, seen = [], [], set()
    for line in raw.splitlines():
        x = json.loads(line)
        row = [x[k] for k in ("paper_id", "repo", "primary_domain", "sample_path", "url")]
        pid, repo, _, path, url = row
        key = (pid, repo.casefold())
        base = "https://github.com/" + repo
        if (not all(isinstance(s, str) and s for s in row) or not _repo(repo)
                or not _safe(path) or key in seen
                or (url != base and not (url.startswith(base + "/")
                    and _safe(url[len(base) + 1:])
                    and re.fullmatch(rf"(?:blob|tree)/{_SHA}(?:/[\w.+/-]+)?", url[len(base) + 1:])))):
            raise ValueError(f"Invalid or duplicate GigaLean paper link: {pid}")
        seen.add(key)
        papers.append(row)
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
                paperIDs=len({row[0] for row in papers}))
