# LibLib version observatory: pilot

This standalone directory is independent of the registry crawl and leaderboard. It is a source metadata audit of 15 selected tracked repositories, not a claim of latest source heads, combined builds, proof verification, or license clearance. Read [the static page](index.html) or [the JSON](versions.json). The pilot carries no new score or ranking inputs.

## What the fields mean

- **Repository identity:** GitHub numeric repository ID, full name, default branch, archive and visibility flags observed in the repository API during the recorded batch. These are current observations, not historical properties of the pinned commit. The repository's role or fork lineage is not inferred.
- **Source snapshot:** the exact source commit already recorded in the pinned LibLib registry, separately fetched through the repository commits API. The commit timestamp is metadata, not the observation timestamp, not the release date, and not proof of current main.
- **Proof assistant toolchain:** the literal `lean-toolchain` file value, with Git blob SHA and exact commit link. A local build path such as Lean's `build/release/stage1` differs from a version selector; `4.39.0-pre` in Lean's compiler CMake source defaults is not a published release. A source tag is not a downloaded binary.
- **Package version:** literal top-level package declaration in a config. The lock's package name and format version are separate fields. Neither a config version nor a requested dependency tag proves a released package. Published release observations come from the GitHub latest-release endpoint at a separate observation timestamp. Five returned releases are recorded with publication time and authoritative release link. Each exact tag's Git ref is followed through annotated tag objects (where present) to the resolved commit, verified using that commit's Git data API. A 404 is explicitly an unavailable latest-release response, not absence of all release tags or prereleases. The release commit is compared to the historical source pin rather than inferred equal.
- **Dependency snapshot:** a committed Lake manifest has its own blob SHA and package records with requested refs, resolved Git revision, source URL, subdirectory and inherited flag. The schema version is the *manifest format*, not the library version. A manifest 404 means no file returned at the historical pin, not a claim of no dependencies. WaveLib/EnergyLib have explicit Mathlib SHA in config but missing manifests at these registry revisions; the declared SHA is not treated as a committed closure. TokenLib config has no declared external requires at this pin; absence of a checked manifest is not an audit of every external build input.
- **License evidence:** top-level package declaration, where present, and a conservative identifier for the root license text at the exact pin. No legal determination about every file, dependency, derivative, or license grant; unknown stays unknown.
- **Proof evidence:** not queried. Arbitrary successful CI or passing file retrieval never establishes proof integrity.

A file evidence object carries path, exact Git blob SHA and exact source-revision URL. This pilot fetched the 15 source commits, repository identities, pinned toolchain/config/manifest/license files through GitHub, then latest-release endpoint and exact tag-ref chains for the returned releases; only missing files are omitted. Mathlib's `lakefile.lean` and Lean's `src/CMakeLists.txt` are handled explicitly rather than fabricated as TOML. Data is a historical observation: don't mutate an old row to call a new commit verified.

## Comparison, not compatibility

Source/subdirectory identity normalizes GitHub URLs case-insensitively and removes trailing `.git` for this GitHub-only pilot. Two manifests are compared by resolved revision on the common identities. A missing manifest is a refusal to compare. Equal resolved source/revision sets are weaker than identical manifest bytes (names, requested refs and other metadata can differ), and both are insufficient to establish actual build compatibility.

The current published latest release observations also expose a practical distinction: Lean's latest endpoint returns v4.37.1 while its pinned compiler source has 4.39.0-pre defaults; Mathlib's v4.37.1 release resolves to the exact revision used in Physlib/Englib locks while the historical Mathlib registry pin declares v4.38.0-rc2. Only FormalChem's observed latest release commit equals its historical registry source pin. These are facts about the observed endpoints, not current main or compiled compatibility.

The strongest informative pair here is Tau Ceti × Mathlib: same declared Lean 4.38.0-rc2 toolchain selector, eight common locked sources, but different Batteries revisions. MEL × AgriLib shares all nine resolved dependencies at these pins, with different manifest blobs. FormalChem/FC each agree with MEL on nine common pins and have an extra package. Physlib × Englib agree on nine shared pins with an extra package for Englib. Actual compatible toolchain binaries, build options, dependency artifacts, import correctness and kernel replay need independent evidence.

## Extend without inflating the directory

Future adapters must keep **one canonical repository identity** (platform + stable repository ID when available), with one-to-many package and release/source-snapshot observations. Index-only candidates (Rocq OPAM packages, Agda index entries) require per-source metadata revisions and explicit unknown identity/visibility/license fields. Isabelle AFP entries inside a single archive are entry-level observations, not individual repositories. The version schema's ecosystem-specific source and dependency records must retain their native meaning: an OPAM version or Agda package index release is not a Lake lock. Multiple historical package URLs are provenance, not extra repositories before canonical stable-ID resolution. A live toolchain or release mismatch is a compatibility lead, not failure or rank adjustment.

## Lightweight reproducibility

No browser libraries, external requests or build-tool installation needed for the static page. The JSON is the source of truth and the static HTML is mechanically rendered from it. Rebuild and validate:
```sh
node docs/versions/build.mjs
node docs/versions/validate.mjs
```
These tests check schema, immutable links, distinct repository identity, exact comparison results (including the same-toolchain mismatch), missing-manifest refusal, four deliberately invalid metadata mutations and byte-for-byte reproducible HTML. They do not fetch the upstream metadata again or assert compiled compatibility. The existing lightweight Pages Node test imports this validator, and the existing headless browser regression follows the Versions navigation on desktop/mobile, checks search, the exact same-toolchain mismatch, the published release source and a contained scrolling table. No extra workflow is introduced.

## Rocq Platform evidence
The two official 8.18.0 pick CSVs and exact source blob pins are retained in platform-picks.json. The adapter joins exact package+version to the pinned OPAM cohort recipe, and canonical identity to the existing overlay. 154 shared names, 18 changes, 2 November-only; four existing repositories/eight recipe matches. This is not a complete lock or build, patch resolution, source replay or license audit. Missing package is not incompatible. No new ranking inputs.
