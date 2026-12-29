# urpackage.github.io: Principles

## How it should work
- Static GitHub Pages catalog and documentation hub for **urPackage** (`urpackage.net`), with zero backend runtime or user tracking.
- Generated pages stay reproducible from their source scripts: edit `canon/characters.json` (or `canon/template.html`) and rebuild via `python3 scripts/build_canon.py`; keep `known-issues.html` synced via `scripts/build_known_issues.py`; keep `llms.txt`, `sitemap.xml`, and JSON-LD in sync when pack versions, downloads, or commission rates change.
- Download totals combine off-site counts (`data/downloads.json` via `scripts/update_downloads.py`) and Cloudflare R2 Worker stats (`downloads.urpackage.net/stats.json`).

## How it should look
- Fast, self-hosted static pages: fonts stay in `assets/fonts/`, images stay metadata-stripped WebP with `640w`/`960w` responsive `srcset`, and the hero keeps a clean portrait crop on mobile.
- Keep `urPackage` visual language consistent (dark studio showcase, amber `#FFB61C` accents, clean typography) and verify visual changes live in a browser across desktop and mobile viewports.
- Canon entries (`canon.html`) must be written in our own words with zero pasted game bios, manuals, wiki text, or technical how-to.

## Security and risk posture
- Real risks that matter here:
  - Never commit game files, third-party copyrighted assets, or unverified text into this public repository.
  - Keep every release download link clickable, verified live, and free of URL shorteners or unapproved third-party redirects.
  - Push only under the `urpackage` GitHub account (`gh auth switch -u urpackage`), then switch back to `jf1shh`.
- Low-priority tradeoffs:
  - Public static site with no login, user input storage, or server state; do not add build frameworks or heavy client bundles unless clearly needed.
