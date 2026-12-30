# SPDX-License-Identifier: 0BSD
"""Read upstream chemistry claims. This importer never runs project code."""
import re
import yaml


class _CatalogLoader(getattr(yaml, "CSafeLoader", yaml.SafeLoader)):
    def construct_mapping(self, node, deep=False):
        mapping = super().construct_mapping(node, deep)
        if len(mapping) != len(node.value):
            raise ValueError("Duplicate YAML key in chemistry catalog")
        return mapping


def catalog(repo: str, files: dict[str, bytes]) -> list:
    """One row per active upstream entry, excluding retirements and promotions."""
    project, root, caveat_key = {
        "FormalChem/chemlib": ("chemlib", "Chemlib", "caveats_en"),
        "FormalChem/FormalChem": ("FormalChem", "FormalChem", "caveats"),
    }[repo]

    def require(ok, why):
        if not ok:
            raise ValueError(f"{repo}: {why}")

    def string(value):
        require(isinstance(value, str) and value.strip(), "missing text")
        return value.strip()

    def load(name):
        data = yaml.load(files[name], Loader=_CatalogLoader)
        require(data["schema_version"] == 1 and data["entries"], "unexpected catalog format")
        return data

    manifest = load("formalization.yaml")
    audit = load("catalog/semantic_metadata.yaml")["entries"]
    require(manifest["project"] == project and manifest["core_library"] == root, "project mismatch")
    require(isinstance(audit, dict) and isinstance(manifest["entries"], list), "invalid entries")
    rows, ids, seen = [], set(), set()
    for e in manifest["entries"]:
        key = string(e["id"])
        require(key in audit and key not in ids, f"missing metadata or duplicate ID {key}")
        ids.add(key)
        require((e["kind"], e["status"], e["axioms"]) == ("core_library", "proved", "standard_only"),
                f"review new claim type for {key}")
        require(e["domain"] in manifest["domains"], f"unknown domain for {key}")
        info = audit[key]
        path = string(e["path"])
        require(path.startswith(root + "/") and re.fullmatch(r"[\w/-]+(?:\.lean)?", path),
                f"unsafe path for {key}")
        primary = string(info["primary_theorem"])
        before = len(seen)
        target = None
        for block in e["verified_declarations"]:
            module = string(block["module"])
            require(module.startswith(root + ".") and re.fullmatch(r"[\w-]+(?:\.[\w-]+)+", module),
                    f"unexpected module for {key}")
            names = block["declarations"]
            require(isinstance(names, list) and names, f"empty declaration group for {key}")
            for value in names:
                name = string(value)
                require(name not in seen, f"duplicate declaration {name}")
                seen.add(name)
                if name == primary:
                    target = module.replace(".", "/") + ".lean"
        require(target is not None, f"unregistered primary theorem for {key}")
        if not path.endswith(".lean"):
            require(target.startswith(path + "/"), f"primary theorem outside {path}")
            path = target
        notes = info[caveat_key]
        require(isinstance(notes, list), f"missing caveat list for {key}")
        notes = [" ".join(string(s).split()) for s in notes]
        excerpt = ""
        if notes:
            first = notes[0]
            excerpt = (f"1 of {len(notes)} · " if len(notes) > 1 else "") + (
                first if len(first) <= 260 else first[:257].rsplit(" ", 1)[0] + "…")
        rows.append([repo, key, string(e["title"]), string(e["domain"]), e["status"],
                     path, len(seen) - before, excerpt])
    require(ids == set(audit), "metadata coverage differs from active inventory")
    return rows
