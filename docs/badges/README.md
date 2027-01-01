# Public repository-specific badge evidence

Three independent badge families, never a combined rank:

1. **GitHub record association (observed).** Public `author_association` field on an exact PR or submitted review record, joined by numeric repository and account IDs. GitHub documents COLLABORATOR as repository invitation, MEMBER as owner-organization membership, OWNER as repository ownership, and CONTRIBUTOR as prior contribution. These are observed public associations, **not** verified current ACLs, admin rights, maintainer authority, or scientific quality. See [GitHub's official enum](https://docs.github.com/en/graphql/reference/issues#authorassociation).
2. **Observed activity.** Actual merged PR evidence and submitted nonblocking COMMENTED review events, repository scoped. An open PR, pending review, or approval without merge is not a merged contribution. A local own-repo merge is not external acceptance. Review event is not overall current review state or proof-quality rating.
3. **Project-issued recognition.** A published official roster with direct GitHub account link, or an exact draft proposing a role. A proposal must not become published recognition until the official roster does. No account name inference, private permission probing, or unobserved/declined status.

## Bounded pilot (2026-12-29–30)

Eight exact public API observations, three repositories and four numeric GitHub identities; 04:57:13–04:58:30 UTC. Raw-body SHA-256 fingerprints correspond to the responses observed then. Only selected necessary public fields were retained, not original full PR/review bodies or personal profile metadata; the raw fingerprints are provenance, not hashes recomputed from extracted fields.

| Account / repository | Observed evidence |
|---|---|
| Svyable · MEL | GitHub COLLABORATOR on [#1704](https://github.com/matheconlib/matheconlib/pull/1704), [#1315](https://github.com/matheconlib/matheconlib/pull/1315), both merged into main; [submitted COMMENTED review](https://github.com/matheconlib/matheconlib/pull/1748#pullrequestreview-6530265461) on another contributor's PR. Core contributor **published** on the [official People roster](https://mathecon.dev/) following merged [#1464](https://github.com/matheconlib/matheconlib/pull/1464). |
| bocowgill · MEL | COLLABORATOR on draft #1464; separately listed as core contributor with GitHub link on [official People roster](https://mathecon.dev/). |
| kajitetsuya · MEL | COLLABORATOR on open [#1748](https://github.com/matheconlib/matheconlib/pull/1748). No merge inferred from this record. |
| Svyable · Mathlib | NONE on open [#47847](https://github.com/leanprover-community/mathlib4/pull/47847); no accepted PR or contributor association inferred. Absence on this one record does not establish anyone's complete history. |
| kim-em · Mathlib | CONTRIBUTOR and actual merged [#34436](https://github.com/leanprover-community/mathlib4/pull/34436). |
| Svyable · LibLib | OWNER association and actual merged own-project [#26](https://github.com/Svyable/LibLib/pull/26), not external acceptance. |

The official MEL People page was queried directly at 04:57:37Z, HTTP 200. Current source roster was inspected at commit `8532720f9c94542cc0f921f96a712f0512816049`, source file blob `9671afe3d6e7c4d479b78343676f1c819fe514ea`: Bo's line is present, Sven's is absent. Open draft #1464 exact head `994ef35e2d75b50831482ec3f365c1dbc6c8bd1f`, file blob `0a2eadc5ff97bb00e36529d9cfba4b486089b2c2` explicitly proposes Sven Benson with GitHub link. These historical checks remain in the preceding Git revision; absence in a published roster is not rejection. On 2026-12-30 at 18:22:41Z a fresh HTTP 200 observation confirmed both names and direct GitHub links in the official Core contributors list, matching current main commit `9c7e56b7468dcde6736b49f83b382cf6d8b6bf5e` and source blob `12518af650404288caf6780466e21975623b494a`. The new section fingerprint hashes the exact raw HTML from the indented Core contributors heading through its closing ul, inclusive. The original eight public API observations remain historical, not refreshed PR counts.

`evidence.json` preserves observation times, raw API endpoints and links, numeric IDs, role associations, exact PR/review metadata, project role source pins, and observation scope. No private ACLs were inspected.

`node --test scripts/public-badges.test.mjs` verifies the exact identity seed, repository/account joins, merged/review evidence, proposed-vs-published boundaries, and negative controls for duplicates, fake admin, cross-repo identity, fake merge, and blocking review. `badgesFor(snapshot, seed, {repositoryId, actorId})` returns independent badge groups. It never derives a badge from popularity or an unverified name. The role evidence is consumed by the public evidence lanes and profile index, separately from scoring.
