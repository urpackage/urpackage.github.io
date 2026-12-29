# urpackage.github.io: Verification Contract

Read before editing; verify every applicable target after the final change (see shared `verify` skill).

## Automated checks
- JavaScript syntax: `for f in *.js; do node --check "$f"; done`
- Python generator syntax: `python3 -B -c "import ast, glob; [ast.parse(open(p).read(), p) for p in glob.glob('scripts/*.py')]"`
- JSON validity: `python3 -c "import json, glob; [json.load(open(p)) for p in glob.glob('data/*.json') + ['canon/characters.json']]"`
- Known-issues generator dry-run (when touching `scripts/build_known_issues.py`, requires network): `python3 -I scripts/build_known_issues.py --dry-run`
- Canon rebuild (when touching `canon/` or `scripts/build_canon.py`): `python3 scripts/build_canon.py`

## Numeric targets
| Metric | Target | How to measure |
|---|---|---|
| JS syntax errors | `0` | `node --check` across all root `*.js` files |
| Python syntax errors | `0` | `ast.parse` check across `scripts/*.py` |
| Invalid JSON data files | `0` | JSON parse across `data/*.json` and `canon/characters.json` |
| Console / broken-asset errors in preview | `0` | Live browser check against `http://127.0.0.1:8765/` |

## End-to-end human check
- Serve locally with `python3 -m http.server 8765 --bind 127.0.0.1` and verify modified pages live in the browser (desktop + mobile viewport, zero broken images, links, or console errors).
- After any pack or version edit, confirm `index.html`, `llms.txt`, and JSON-LD agree on names, versions, and download links; for new uploads, also register the URL in `scripts/update_downloads.py` (for `data/downloads.json` stats) and add new R2 files to `PROJECT` in the `urpackage-downloads` Worker.
- If a check misses, fix the root cause and re-run until green (stop after 3 stuck retries and report the blocker).
