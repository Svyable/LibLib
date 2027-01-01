#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD
"""Validate the staged second Lean source metadata cohort without proof ingestion.
The optional pinned metadata-manifest input reproduces the entire cohort
selection, including review holds. No API requests here.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
from registry_baseline import historical_registry

SHA = re.compile(r"[0-9a-f]{40}")
SLUG = re.compile(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+")
BASE_PATHS = ("docs/recon/reservoir-cohort-500.json",
              "docs/recon/agda-cohort.json", "docs/recon/rocq-cohort.json",
              "docs/recon/lean-source-cohort.json")


def read(path):
    return json.loads(path.read_bytes())


def git_blob(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()


def baseline(root, data, pin):
    registry = historical_registry(root, data["baseline"]["sourceBlobs"]["docs/registry.json"])
    if pin:
        for path, digest in data["baseline"]["sourceBlobs"].items():
            if path == "docs/registry.json":
                continue  # Already checked against the exact historical blob.
            assert git_blob((root/path).read_bytes()) == digest, path
    rows = registry + [row for path in BASE_PATHS for row in read(root/path)["libraries"]]
    pal = read(root/"docs/registrations/registrations.json")
    rows += [{"repo": r["source"]["repository"]} for r in pal["entries"]]
    observed = read(root/"docs/recon/identity-observations.json")["observations"]
    tracked = read(root/"docs/recon/reservoir-cohort-500.json")["extension"]["trackedIdentities"]
    versions = read(root/"docs/versions/versions.json")["repositories"]
    raw = {r["repo"].lower() for r in rows}
    aliases = raw | {o[k].lower() for o in observed for k in ("requested","canonical") if o.get(k)}
    numeric = {str(o["githubRepositoryId"]) for o in rows+observed+tracked+pal["repositoryIdentities"] if o.get("githubRepositoryId")}
    numeric |= {str(v["identity"]["id"]) for v in versions if v.get("identity",{}).get("id")}
    opaque = {o[k] for o in rows+observed+tracked for k in ("githubNodeId","sourceId") if o.get(k)}
    return raw, aliases, numeric, opaque


def classify(row):
    source, tier = row["discovery_source"], row["tier"]
    if source in ("transitive_lake","lake_project","reservoir_index"):
        return "package-or-dependency-candidate"
    if source == "polyglot_lean":
        return "polyglot-source-candidate"
    if tier == "formalized-papers" or source == "arxiv_paper":
        return "research-result-or-corpus"
    return {"conjectures-blueprints":"domain-or-conjecture-project",
            "systems-hardware-physics":"verification-or-scientific-project",
            "core-foundation":"foundation-or-tool-project",
            "ai-provers":"tool-or-benchmark","mit-cba":"research-formalization"}.get(tier,"unknown-lean-source")


def reason(row):
    s = row["discovery_source"]
    if s == "palomar_registry": return "palomar"
    if s == "gitlab_forge": return "nonGitHub"
    if s == "divergent_fork": return "divergentFork"
    if row["repo"].lower().startswith("palomararchive/"): return "preservationNamespace"
    if not SLUG.fullmatch(row["repo"]): return "invalidSlug"
    if not SHA.fullmatch(row.get("head_sha") or ""): return "unpinned"
    if row["formal_files"] <= 0: return "zeroLeanFiles"
    return None


def reproduce(manifest, aliases, data):
    sel = data["selection"]
    rows = [r for r in manifest["shards"] if r["proof_assistant"]=="lean4"]
    assert len(rows) == len({r["repo"].lower() for r in rows}) == sel["totalLean4Manifest"]
    existing = [r for r in rows if r["repo"].lower() in aliases]
    unmatched = [r for r in rows if r["repo"].lower() not in aliases]
    assert len(existing)==sel["knownSlugOrAliasOverlap"] and len(unmatched)==sel["unmatched"]
    excluded = Counter(reason(r) for r in unmatched if reason(r))
    assert dict(excluded)==sel["excluded"]
    eligible = [r for r in unmatched if not reason(r)]
    assert len(eligible)==sel["eligible"]
    priority = sel["preferredSources"]
    pool = sorted((r for r in eligible if r["discovery_source"] in priority),
                  key=lambda r:(priority.index(r["discovery_source"]),r["repo"].lower()))
    assert len(pool)==sel["priorityPool"]
    names = {x.split("/")[-1] for x in aliases}
    pins = {r["head_sha"] for r in manifest["shards"] if r["repo"].lower() in aliases and r.get("head_sha")}
    holds, chosen = [], []
    manual = set(data["manualNamedHolds"])
    for r in pool:
        slug=r["repo"].lower()
        name=slug.split("/")[-1]
        why = ("manually hold related/copy/diagnostic source pending identity review" if slug in manual else
               "same final repository name; not evidence of identity, hold for later review" if name in names else
               "shared exact revision; no independent lineage claim, hold for review" if r["head_sha"] in pins else None)
        if why:
            holds.append({"repo":r["repo"],"reason":why})
            continue
        chosen.append(r)
        names.add(name)
        pins.add(r["head_sha"])
    assert holds==data["reviewHolds"] and len(holds)==sel["manualReviewHolds"]
    assert len(chosen)==sel["qualifiedPreferredPool"]
    for actual, expected in zip(data["libraries"][:499],chosen[:499],strict=True):
        source = actual["sources"][0]
        assert actual["repo"]==expected["repo"]
        assert actual["candidateKind"]==classify(expected)
        assert (source["head"],source["leanFileCount"],source["sourceTier"],source["sourceTrustLabel"],source["discoverySource"])==(
            expected["head_sha"],expected["formal_files"],expected["tier"],expected["trust_level"],expected["discovery_source"])
    return {"reproducedGigaLeanCandidates":499,"reviewHolds":len(holds),"manifestRows":len(rows)}


def validate(data, raw, aliases, numeric, opaque):
    b,sel=data["baseline"],data["selection"]
    assert data["schemaVersion"]==1 and data["kind"]=="lean-source-metadata-continuation"
    assert len(raw)==b["rawDistinctSlugs"]==1222
    assert len(aliases)==b["slugAndAliasUnion"]==1249
    assert len(numeric)==b["knownExplicitNumericIds"]==118
    assert len(opaque)==b["knownOpaqueNodeIds"]==1029
    rows=data["libraries"]
    assert len(rows)==sel["totalCandidates"]==500
    seen,names,pins=set(),{x.split("/")[-1] for x in aliases},set()
    categories,kinds=Counter(),Counter()
    for i,r in enumerate(rows):
        assert SLUG.fullmatch(r["repo"])
        key=r["repo"].lower()
        name=key.split("/")[-1]
        assert key not in aliases|seen and name not in names
        seen.add(key);names.add(name)
        assert r["id"]=="lean-candidate--"+key
        assert r["ecosystem"]=="Lean" and r["status"]=="source-listed"
        assert r["buildStatus"]==r["proofAuditStatus"]=="not-assessed"
        kinds[r["candidateKind"]]+=1
        assert len(r["sources"])==1
        s=r["sources"][0]
        assert s["repo"]==r["repo"] and SHA.fullmatch(s["head"]) and s["head"] not in pins
        pins.add(s["head"])
        assert isinstance(s["leanFileCount"],int) and s["leanFileCount"]>0
        if i<499:
            assert s["source"]=="gigalean" and s["discoverySource"] in sel["preferredSources"]
            assert s["discoverySource"]!="palomar_registry"
            categories[s["discoverySource"]]+=1
            assert all(r[f] is None for f in ("githubRepositoryId","githubNodeId","visibility","license","archived","fork","defaultBranch","observedHead"))
            assert r["candidateKind"]==classify({"discovery_source":s["discoverySource"],"tier":s["sourceTier"]})
        else:
            assert s["source"]=="direct-source-metadata" and r["repo"]=="peterburton1728/sets-of-uniqueness"
            assert r["githubRepositoryId"]=="1515850928" and r["githubRepositoryId"] not in numeric
            assert r["githubNodeId"]=="R_kgDOWloMsA" and r["githubNodeId"] not in opaque
            assert s["head"]==r["observedHead"]=="762cddb5aaeb65099762cb79339ad09fcd1a2565"
            assert (s["leanFileCount"],s["portedBorelDetLeanFiles"],s["treeTruncated"])==(72,32,False)
            assert s["toolchain"]=="leanprover/lean4:v4.37.1"
            assert all(SHA.fullmatch(s[k]) for k in ("toolchainBlob","lakefileBlob","mathlibRevision","licenseBlob","noticeBlob","proofReportBlob"))
            assert r["visibility"]=="public" and r["archived"] is False and r["fork"] is False
    assert dict(categories)==sel["sourceCategories"]
    assert dict(kinds)==sel["candidateCategories"]
    for n,sample in zip((50,100),data["sampleAudit"],strict=True):
        ss=rows[:n]; p=[r["sources"][0] for r in ss]
        assert sample["checkedRows"]==sample["distinctSlugs"]==sample["positiveLeanFileCount"]==sample["exactHeadFormat"]==n
        assert sample["knownAliasCollisions"]==sample["palomarSourceRows"]==0
        assert dict(Counter(x["discoverySource"] for x in p))==sample["sourceCategories"]
        assert dict(Counter(x["candidateKind"] for x in ss))==sample["candidateCategories"]
    return {"newCandidates":500,"GigaLean":499,"directSources":1,"unknownIdentity":499,
            "proofsIndependentlyAuditedByThisBatch":0,"prefixChecks":[50,100],"candidateCategories":dict(kinds)}


def main():
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parent.parent)
    p.add_argument("--giga-manifest",type=Path)
    p.add_argument("--pinned-baseline",action="store_true")
    a=p.parse_args()
    data=read(a.root/"docs/recon/lean-source-batch2.json")
    base=baseline(a.root,data,a.pinned_baseline)
    result=validate(data,*base)
    if a.giga_manifest:
        raw=a.giga_manifest.read_bytes()
        assert git_blob(raw)==data["sourceRefs"]["gigalean"]["manifestBlob"]
        result.update(reproduce(json.loads(raw),base[1],data))
    print(json.dumps(result,sort_keys=True))


if __name__=="__main__":
    main()
