#!/usr/bin/env python3
"""Regenerate data/projects.json from the GitHub API (public repos only).

Usage:  python3 scripts/build_catalog.py [--user mojomast] [--out data/projects.json]
Auth:   optional GITHUB_TOKEN / GH_TOKEN env var (raises the rate limit). Only the
        public `users/<user>/repos` endpoint is used, so private repos can never appear.
Stdlib only; no clones; metadata only.
"""
import argparse, json, os, re, sys, urllib.request, datetime, pathlib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
EXCLUDE_SELF = {"projects"}  # this catalog's own repo


def fetch(user):
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    page, out = 1, []
    while True:
        url = f"https://api.github.com/users/{user}/repos?per_page=100&page={page}&type=owner&sort=pushed"
        req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "mojomast-catalog"})
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        with urllib.request.urlopen(req, timeout=30) as r:
            batch = json.load(r)
        out += batch
        if len(batch) < 100:
            return out
        page += 1


def categorize(repo, cfg):
    name = repo["name"]
    if name in cfg["overrides"]:
        return cfg["overrides"][name]
    fields = {"name": name, "topics": " ".join(repo["topics"]), "description": repo["description"] or ""}
    for rule in cfg["rules"]:
        rx = re.compile(rule["match"], re.I)
        if any(rx.search(fields[f]) for f in rule["fields"]):
            return rule["category"]
    return cfg["fallback"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--user", default="mojomast")
    ap.add_argument("--out", default=str(ROOT / "data" / "projects.json"))
    a = ap.parse_args()
    cfg = json.load(open(HERE / "categories.json"))
    items = []
    for r in fetch(a.user):
        if r.get("private") or r["name"] in EXCLUDE_SELF:
            continue
        item = {
            "name": r["name"],
            "description": r["description"] or "",
            "language": r["language"],
            "topics": r.get("topics") or [],
            "stars": r["stargazers_count"],
            "forks": r["forks_count"],
            "pushed": r["pushed_at"],
            "created": r["created_at"],
            "url": r["html_url"],
            "homepage": (r.get("homepage") or "").strip() or None,
            "fork": bool(r["fork"]),
            "archived": bool(r["archived"]),
            "license": (r.get("license") or {}).get("spdx_id"),
        }
        item["category"] = "Forks" if item["fork"] else categorize(item, cfg)
        if item["homepage"] and not re.match(r"^https?://", item["homepage"]):
            item["homepage"] = "https://" + item["homepage"]
        items.append(item)
    items.sort(key=lambda x: x["pushed"], reverse=True)
    data = {
        "owner": a.user,
        "generated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "counts": {"total": len(items), "original": sum(not i["fork"] for i in items), "forks": sum(i["fork"] for i in items)},
        "repos": items,
    }
    pathlib.Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    # keep output stable: only rewrite if repo data changed
    old = None
    try:
        old = json.load(open(a.out))
    except Exception:
        pass
    if old and old.get("repos") == items:
        print(f"No change ({len(items)} repos).")
        return
    json.dump(data, open(a.out, "w"), indent=1, ensure_ascii=False)
    print(f"Wrote {a.out}: {data['counts']}")


if __name__ == "__main__":
    sys.exit(main())
