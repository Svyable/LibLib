# Lean Lightcone: neutral theorem propagation

This is LibLib's public evidence explorer across participating Lean
projects. It is not one researcher's personal factory, a new leaderboard,
a universal proof graph or a claim to have indexed the most important
mathematics in the world.

## Canonical sources at the initial audited checkpoint

The application imports the existing validation of
[curated source lineage](../declarations/lineage.json), [reuse
pilot](../reuse/pilot.json), [removal report](../reuse/removal.json),
[active receipt register](../adoption/receipts.json), and
[MIT GLₙ published bridge metadata](../bridges/gln.json).
No proof contents or third-party search response corpus is recopied.
The small [L4 source locator extension](l4-locators.json) was inspected
at the exact declared Git revisions: all 60 distinct endpoints are
pinned to observed file blobs and source lines, including one anonymous
example site that is not falsely attributed a Lean declaration name.
A module inside a Lake package that is not at the repository root has
that folder in `packageRoot`; the path must still match its module name.

The neutral projector uses exact (repository, revision, path,
declaration or explicitly labelled anonymous source site) identities.
It joins duplicate observations only if both endpoints and relationship
kind agree exactly; a shared name or statement at a different revision
does not establish identical proof identity. Donor→consumer is the
direction for invocation and withdrawal records. The MIT result-family
edges are separately dotted, reported associations which may be
indirect. Their 8/8 or 6/8 outcomes apply to entire challenge sets, not
individual outcomes, source author assertions or downstream adoption.
The MIT published artifacts retain their original base revision and
content digest, not a fabricated Git blob in the original GLₙ tree.

Selected corpus: 76 exact proof-use relationships and 73
published bridge-family associations, 175 distinct connected artifacts.
There are 9 original-proof and 3 adapted-example withdrawal records in
the canonical pilot, 32 active L4 receipts (one exactly overlapping a
pilot edge), and 0 recorded L5 adoptions. These are overlapping evidence
counts, not a sum of new theorems. Four editorial lineage links are
deliberately excluded. A failed original-removal checksum leaves the
pilot source observations eligible without inventing verification.
Distinct observed accounts and a merged disposition do not by
themselves constitute independent L5 adoption. A same-account transfer,
anonymous example, draft, source reference and separately replayed proof
are all labelled distinctly.

Search and filters are entirely local to these pinned evidence files.
The focused graph uses nearest observed incoming/outgoing links, capped
at four neighbors per side; the full adjacent list is retained.
The candidate list sorts by observed original-withdrawal incidence and
then outgoing/incoming exact relationships, not by mathematical
importance or historical priority. Earliest displayed date means
earliest observation in the retained receipts only. No inferred dates
of discovery or ownership, global rank, reputation score or
transitive adoption. New neutral providers may be added via the same
canonical [receipt standard](../reuse-receipt-standard.md) and source
verification; update the exact locators and regression checkpoint when
the audited corpus changes. No code automatically publishes claims.

## Reproduction

    node --test scripts/lightcone.test.mjs
    python3 -m http.server 4173 --directory docs
    node docs/tests/lightcone.mjs

The last command requires Playwright 1.56.1 and Chromium. The scoped
CI gate uses Ubuntu 24.04; it verifies actual 320px, 390px and desktop
render/navigation, not visual placeholders.
