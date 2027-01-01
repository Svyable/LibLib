# GigaLean discovery → native tracked libraries

Three additional independently verified public Lean 4 projects expand the registry from 222 to 225 if this intake lands. This is a candidate intake, not a new score or completed history crawl.

| Project | Current default source | Observed native merged PR sample | Distinct sampled author IDs | Admission |
|---|---|---:|---:|---|
| [Arthur742Ramos/Metatheory](https://svyable.github.io/LibLib/finder/?repo=Arthur742Ramos%2FMetatheory) | [fae43d9e](https://github.com/Arthur742Ramos/Metatheory/blob/fae43d9e77f5ee331f5d22130ef0e4ffbbee6bd7/Metatheory/Lambda/Confluence.lean) | 4 of 4 closed | 1 | Explicit requested standalone project; not collaborative breadth |
| [plclub/sf-in-lean](https://svyable.github.io/LibLib/finder/?repo=plclub%2Fsf-in-lean) | [34d376de](https://github.com/plclub/sf-in-lean/blob/34d376de9fc1a662c5efbb9caec3bdda323d7e4d/LF/Logic.lean) | 20 of 20 sampled closed | 5 | Independent multi-author formalization |
| [Paper-Proof/paperproof](https://svyable.github.io/LibLib/finder/?repo=Paper-Proof%2Fpaperproof) | [86dd2b80](https://github.com/Paper-Proof/paperproof/blob/86dd2b804aec63768b6f2359f570c912abfdbf06/lean/v4.27.0/Paperproof.lean) | 17 of 20 sampled closed | 6 | Independent multi-author proof tooling |

## Discovery is not merge evidence

The actual public LibLib Finder index, observed at 20:17:26 UTC and built from GigaLean catalog revision `7a4e5803bf57233085ef7bb4c51a915f4a8248d1`, included 64 Arthur742Ramos repository rows, none with tracked merge metrics at that observation. Metatheory was already searchable, with 164 GigaLean-reported Lean files at source commit `527ff88ec66d06cb6920e327bcd91a8a18165326`. Its newer verified default head differs. Owner attribution and reported files do not establish merged contributions, independent mathematical work, or individual authorship. All 64 remain discovery candidates; no mass owner-repository intake is implied.

The latter two projects are GigaLean discovery leads absent from the pinned GitHub survey; both are Reservoir packages. Several apparently promising GigaLean leads (PNT+, Comparator and LeanSAT among them) were excluded from this active intake because current GitHub metadata reports archived repositories. They may remain discoverable as historical resources.

The [source receipt](giga-intake.json) records the public GigaLean/Finder snapshots, current independent public nonfork metadata with canonical numeric IDs, exact source/toolchain/blob pins, actual merged PR records and complete closed-result search totals (4, 443 and 22; search-index estimates at observation). No source code was executed. Paperproof contains a versioned Lean subproject; a root toolchain and a pinned file are not a compatibility or build certificate.

## Scope and budget

41 eligible native merged PR observations contain 12 distinct numeric User IDs. Closed-unmerged PRs and bots/placeholders are excluded. The three initial history estimates total seven 100-row pages (one extra page per indexed closed count); search indexing and future activity can change costs. The 260-page allowance is unchanged.

Against the dated pre-#70 19:55 UTC baseline, four sampled IDs were absent from its full account directory and five lacked a positive primary observation; one already-primary ID overlaps #70's bounded sample. The actual deployed post-#70 profile index observed at 20:27:15.248 UTC (222 tracked, 219 complete, 26,996 indexed accounts and 2,875 primary authors; SHA-256 `8188152cd56275d364726a788efef799b6be95966ae8e007660278dec9f39ae5`) was rechecked: the same four IDs are still absent from that published account index and five lack positive primary observations. These are bounded sample membership comparisons, not new rank credits. Metatheory's sole sampled author Arthur was already in that prior primary population; inclusion recognizes the standalone library and its four real PR events through the existing collector, not additional collaborator breadth.

Run `node --test scripts/giga-intake.test.mjs` to verify the receipt structure, repository identity, standalone exception, exact source pins and budget. The test does not refetch the mutable APIs. Existing coverage and ranking rules remain unchanged.
