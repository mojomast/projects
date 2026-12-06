# The Source Directory

A browsable catalog of every **public** repository by [@mojomast](https://github.com/mojomast).
Live: <https://mojomast.github.io/projects/>

The layout and look are borrowed from [`ussysite6`](https://github.com/mojomast/ussysite6) (SLOP ILLUSTRATED):
the same three paper stocks (Cream / Blueprint / Darkroom), the same six typefaces, crop marks, folio
headers and footers, and the "Source Room" directory with a reading-list desk. It is a plain static site
(no build step): `index.html`, `catalog.css`, `catalog.js`, and `data/projects.json`.

## Features
- Search (press `/`), filter by category, language and topic, sort by recently updated / newest / stars / name.
- Cards or a Source Room style directory view. Forks live in a separate collapsible section.
- Save projects to a reading list and copy it as Markdown (stored in your browser only).
- Filters are mirrored in the URL hash, so a filtered view can be shared.

## Refreshing the data
```bash
python3 scripts/build_catalog.py            # uses only the public API; GITHUB_TOKEN is optional
git add data/projects.json && git commit -m "refresh" && git push
```
`.github/workflows/refresh.yml` does this weekly (Mondays 09:17 UTC) and on manual dispatch
(Actions → Refresh catalog → Run workflow), using the default `GITHUB_TOKEN`.
Only `users/<owner>/repos` is queried, so private repositories can never appear.

## Categories
Categories are derived by regex rules and per-repo overrides in `scripts/categories.json`
(first match wins; forks are always "Forks"). Edit that file and re-run the script to re-sort.

## Local preview
`python3 -m http.server` and open <http://localhost:8000/>.
