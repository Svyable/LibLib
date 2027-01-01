# Lean changes in external merges

[Explore the evidence](https://svyable.github.io/LibLib/profiles/?id=129682319&tab=upstream#content) · [Dated snapshot](upstream.json) · [Collector](../../scripts/profile-upstream.py)

The December 30, 2026 18:23 UTC sample covers GitHub ID 129682319's 52 external primary PRs recorded in LibLib's [merge receipts](https://svyable.github.io/LibLib/receipts.json). All 36 MathEconLib merges had a matching PR number and second parent equal to the PR head. All 16 Formal Conjectures landings had one parent and ended their subject with the corresponding PR number. The GitHub merge record binds the account to the PR. A PR can have other authors.

| Project | Merges | New theorem or lemma headers in changed paths | Body detected | Placeholder detected |
|---|---:|---:|---:|---:|
| MathEconLib | 36 | 371 | 371 | 0 |
| Formal Conjectures | 16 | 41 | 21 | 20 |

The [text scanner](../../scripts/frontier.py) masks comments and strings, follows simple namespaces and sections, and looks for same-line names. It compares changed or added regular Lean source paths in MathEconLib, MathEconLibExamples and FormalConjectures with each first parent. Tests, root aggregators and documentation are outside this scan. Headers in a new file or namespace can reflect moves or renames. Each entry gives path, line, command, apparent qualified name and body status. Three PRs lack new theorem or lemma headers under this rule and are retained.

Body detection means that the scanner found a body separator and no visible sorry or admit token in the apparent command block. Generated declarations and macros can escape detection. The scan does not compile projects, verify dependencies, distinguish every kind of statement, test placeholder-free transitive proofs, or establish who wrote a line. These observations contribute no ranking points.

## Tracing later references

The bounded comparison uses [MathEconLib's first-parent history](https://github.com/matheconlib/matheconlib/tree/9c7e56b7468dcde6736b49f83b382cf6d8b6bf5e). Candidates require a distinctive ASCII final name of at least 12 characters, a single matching origin among the inspected PRs, and a later PR by another GitHub account. The later file must be new to its path, outside tests, and contain the token on a non-command line after masking. The script keeps the first occurrence per provider PR, declaration and client PR. It verifies a unique matching theorem or lemma in the later source tree with the same apparent qualified name and original path, and a direct import or one intermediate module.

Three references survived. Two further candidates in [#1466](https://github.com/matheconlib/matheconlib/pull/1466) had same-named declarations in the new file and were excluded. The source links make a manual check possible. Compiled name resolution, proof reuse and scientific impact require further evidence. The separate curated reuse panel can cover some of the same work. The two totals must never be added.

## Reproduce

Run from the repository root using Git, Python 3 and public GitHub access. The cache names in these commands match the script. The snapshot pins its cutoff. Later changes to historical merge evidence may require the original receipts to reproduce it.

```sh
mkdir -p /tmp/profile-check
curl -fsSL https://svyable.github.io/LibLib/receipts.json -o /tmp/profile-check/receipts.json
git clone --bare --no-tags --single-branch --branch main https://github.com/matheconlib/matheconlib.git /tmp/profile-check/history
git init --bare /tmp/profile-check/fc
node -e "for (const p of require('./docs/profiles/upstream.json').pulls) if (p.repo.startsWith('google-deepmind/')) console.log(p.merge)" |
  xargs git -C /tmp/profile-check/fc fetch --no-tags --depth=2 https://github.com/google-deepmind/formal-conjectures.git
python3 -B scripts/profile-upstream.py /tmp/profile-check/receipts.json /tmp/profile-check > /tmp/profile-check/replayed.json
cmp docs/profiles/upstream.json /tmp/profile-check/replayed.json
```
