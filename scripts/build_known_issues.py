#!/usr/bin/env python3
"""Build the Known Issues page from GitHub issues labeled "known-issue".

Source: https://github.com/urpackage-org/mod-packs-issues (public).
Writes data/known-issues.json and rewrites the block between the
KNOWN-ISSUES markers in known-issues.html, so the page works without JS.

Runs from .github/workflows/known-issues.yml. Standard library only.
  python -I scripts/build_known_issues.py            # fetch + write
  python -I scripts/build_known_issues.py --dry-run  # fetch + print, no write
  python -I scripts/build_known_issues.py --offline  # rebuild HTML from the JSON
If GitHub can't be reached, the files are left as they are.
"""
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "data" / "known-issues.json"
PAGE = ROOT / "known-issues.html"
REPO = "urpackage-org/mod-packs-issues"
REPO_URL = f"https://github.com/{REPO}"
NEW_ISSUE = f"{REPO_URL}/issues/new/choose"
START, END = "<!-- KNOWN-ISSUES:START -->", "<!-- KNOWN-ISSUES:END -->"

# Released packs only, in page order. (anchor, label, title, version, game)
PACKS = [
    ("u2-roster", "pack: U2 Roster", "Unreal II Characters for UT2004", "v1.1", "UT2004"),
    ("uc2-roster", "pack: UC2 Roster", "Unreal Championship 2 Roster", "FinalRev 5.5.3", "UT2004"),
    ("ut3-roster", "pack: UT3 Roster", "UT3 Characters for UT2004", "v1.3", "UT2004"),
    ("ut99-roster", "pack: UT99 Roster", "Unreal Tournament (1999) Roster", "v1.1", "UT2004"),
    ("hebeny", "pack: Hebeny", "Hebeny (UC1 Memphis)", "v1.1", "UT2004"),
    ("mr-crow-harlequin", "pack: Mr. Crow & Harlequin", "Mr. Crow & Harlequin", "v1.2 (2009)", "UT3"),
    ("cathode-divisor", "pack: Cathode & Divisor", "Cathode & Divisor", "v1.0 (2009)", "UT3"),
    ("ut99-robots", "pack: UT99 Robots", "UT99 Robots", "v1.1 (2009)", "UT3"),
    ("nova-terra", "pack: Nova Terra", "Nova Terra", "v1.0 (2010)", "UT3 + UT2004"),
    ("jeanette", "pack: Jeanette", "Jeanette", "beta v1.1 (2009)", "UT3"),
    ("gow-marcus-dom", "pack: GoW Marcus & Dom", "Gears of War Marcus & Dom", "beta v1.0 (2010)", "UT2004"),
    ("uc2-music", "pack: UC2 Music", "UC2 Music mutator", "", "UT2004"),
    ("uc2-death-effects", "pack: UC2 Death Effects", "UC2 death effects mutator", "", "UT2004"),
]
STATUS_LABELS = {"fixed-in-next": "Fixed in next release", "wontfix": "Left as-is", "confirmed": "Confirmed"}


def fetch_issues():
    items, page = [], 1
    token = os.environ.get("GITHUB_TOKEN")
    while True:
        url = f"https://api.github.com/repos/{REPO}/issues?labels=known-issue&state=open&per_page=100&page={page}"
        req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "urPackage-known-issues"})
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        with urllib.request.urlopen(req, timeout=30) as r:
            batch = json.load(r)
        items += [i for i in batch if "pull_request" not in i]
        if len(batch) < 100:
            return items
        page += 1


def build_data(issues):
    by_label = {p[1]: p for p in PACKS}
    packs = {p[0]: {"id": p[0], "title": p[2], "version": p[3], "game": p[4], "issues": []} for p in PACKS}
    other = []
    for i in sorted(issues, key=lambda x: x["number"]):
        labels = [l["name"] for l in i.get("labels", [])]
        entry = {
            "number": i["number"],
            "title": i["title"],
            "url": i["html_url"],
            "status": [s for s in STATUS_LABELS if s in labels],
            "updated": i["updated_at"][:10],
        }
        hits = [by_label[l][0] for l in labels if l in by_label]
        if hits:
            for pid in hits:
                packs[pid]["issues"].append(entry)
        else:
            other.append(entry)
    out = [packs[p[0]] for p in PACKS]
    if other:
        out.append({"id": "other", "title": "Other", "version": "", "game": "", "issues": other})
    return {
        "source": REPO_URL,
        "report": NEW_ISSUE,
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "open_known_issues": len(issues),
        "packs": out,
    }


def render(data):
    e = html.escape
    rows = []
    for p in data["packs"]:
        meta = " · ".join(x for x in (p["game"], p["version"]) if x)
        n = len(p["issues"])
        rows.append(f'          <article class="hud-panel ki-pack" id="{e(p["id"])}">')
        rows.append(f'            <div class="ki-head"><h2>{e(p["title"])}</h2><span class="ki-count{" ki-zero" if not n else ""}">{n} open</span></div>')
        if meta:
            rows.append(f'            <p class="ki-meta">{e(meta)}</p>')
        if n:
            rows.append('            <ul class="ki-list">')
            for i in p["issues"]:
                tags = "".join(f' <span class="ki-tag ki-{s}">{e(STATUS_LABELS[s])}</span>' for s in i["status"] if s != "confirmed")
                rows.append(f'              <li><a href="{e(i["url"])}" target="_blank" rel="noopener noreferrer"><span class="ki-num">#{i["number"]}</span> {e(i["title"])}</a>{tags}</li>')
            rows.append("            </ul>")
        else:
            rows.append('            <p class="ki-none">No known issues.</p>')
        rows.append("          </article>")
    stamp = data["updated"][:10]
    rows.append(f'          <p class="ki-updated">Updated {stamp} from <a href="{e(data["source"])}/issues?q=is%3Aissue+is%3Aopen+label%3Aknown-issue" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>')
    return "\n".join(rows)


def write_page(data):
    page = PAGE.read_text(encoding="utf-8")
    block = f"{START}\n{render(data)}\n          {END}"
    new = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _: block, page, flags=re.S)
    PAGE.write_text(new, encoding="utf-8")


def main():
    args = set(sys.argv[1:])
    if "--offline" in args:
        data = json.loads(OUT_JSON.read_text(encoding="utf-8"))
        write_page(data)
        return
    try:
        issues = fetch_issues()
    except Exception as exc:  # keep the last good page
        print(f"GitHub fetch failed, keeping current files: {exc}", file=sys.stderr)
        return
    data = build_data(issues)
    if "--dry-run" in args:
        print(json.dumps(data, indent=2))
        return
    old = json.loads(OUT_JSON.read_text(encoding="utf-8")) if OUT_JSON.exists() else {}
    if old and {k: v for k, v in old.items() if k != "updated"} == {k: v for k, v in data.items() if k != "updated"}:
        print("No change")
        return
    OUT_JSON.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    write_page(data)
    print(f"Wrote {data['open_known_issues']} known issues")


if __name__ == "__main__":
    main()
