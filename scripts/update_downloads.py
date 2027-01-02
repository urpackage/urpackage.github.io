#!/usr/bin/env python3
"""Collect public download counts for urPackage mods and write data/downloads.json.

Runs daily from .github/workflows/download-stats.yml. Standard library only.
If a source fails, its last known numbers are kept and marked stale, so the
public total never drops because a site was briefly down.
"""
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "downloads.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 urPackage-stats"

# Every counted upload, grouped by project. "key" is the source's own id.
PROJECTS = {
    "u2roster": "Unreal II Characters for UT2004",
    "uc2": "Unreal Championship 2 Roster (all builds)",
    "ut3roster": "Unreal Tournament 3 Roster (all builds)",
    "ut99roster": "Unreal Tournament (1999) Roster",
    "hebeny": "Hebeny (UC1 Memphis)",
    "unrealizer": "Unrealizer",
    "urgldrv": "UrGLDrv",
    "robots": "UT99 Robots for UT3",
    "crow": "Mr. Crow & Harlequin for UT3",
    "cathode": "Cathode & Divisor for UT3",
    "nova": "Nova Terra (StarCraft II)",
    "jeanette": "Jeanette (VTMB) for UT3",
}

NEXUS = [  # (game domain, mod id, project)
    ("unrealtournament2004", 2528, "u2roster"),
    ("unrealtournament2004", 2472, "uc2"),
    ("unrealtournament2004", 2513, "ut3roster"),
    ("unrealtournament2004", 2515, "hebeny"),
    ("unrealtournament2004", 2516, "unrealizer"),
    ("unrealtournament2004", 2518, "ut99roster"),
    ("unrealtournament3", 154, "robots"),
    ("unrealtournament3", 155, "cathode"),
    ("unrealtournament3", 156, "crow"),
    ("unrealtournament3", 157, "jeanette"),
    ("unrealtournament3", 158, "nova"),
]

MODDB = [  # (path, project)
    ("/games/unreal-tournament-2004/addons/unreal-ii-roster-for-ut2004-v10", "u2roster"),
    ("/games/unreal-tournament-2004/addons/uc2-finalrev-552-lean", "uc2"),
    ("/games/unreal-tournament-2004/addons/uc2-finalrev-551-lean", "uc2"),
    ("/games/unreal-tournament-2004/addons/uc2-finalrev-55", "uc2"),
    ("/games/unreal-tournament-2004/addons/uc2-finalrev5-0", "uc2"),
    ("/games/unreal-tournament-2004/addons/uc2-finalrev4", "uc2"),
    ("/games/unreal-tournament-2004/addons/unreal-championship-2-model-pack-final-rev31", "uc2"),
    ("/games/unreal-tournament-2004/addons/ut3-characters-for-ut2004-v10", "ut3roster"),
    ("/games/unreal-tournament-2004/addons/unreal-tournament-1999-roster-v10", "ut99roster"),
    ("/games/unreal-tournament-2004/addons/hebeny-uc1-memphis-for-ut2004-v10", "hebeny"),
    ("/games/unreal-tournament-2004/downloads/unrealizer-v010", "unrealizer"),
    ("/games/unreal-tournament-2004/downloads/urgldrv-v036-opengl-43-pbrhdr-renderer-ut2004-ut99", "urgldrv"),
    ("/games/unreal-tournament-3/addons/ut99-robots-for-ut3-xan-mark-i-xan-mark-ii-warboss", "robots"),
    ("/games/unreal-tournament-3/addons/mr-crow-harlequin-ut2004-for-ut3", "crow"),
    ("/games/unreal-tournament-3/addons/cathode-divisor-ut2004-for-ut3", "cathode"),
    ("/games/unreal-tournament-3/addons/nova-terra-starcraft-ii-for-ut3", "nova"),
    ("/games/unreal-tournament-3/addons/jeanette-vampire-the-masquerade-bloodlines-for-ut3", "jeanette"),
]

UTZONE = [  # (file id, project)
    (4740, "u2roster"),
    (3414, "uc2"), (4732, "uc2"),
    (3466, "ut3roster"), (4733, "ut3roster"),
    (4734, "ut99roster"),
    (4735, "hebeny"),
    (4736, "unrealizer"),
    (2662, "robots"), (2667, "robots"),
    (4730, "crow"),
    (4731, "cathode"),
    (3612, "nova"), (3613, "nova"),
    (2663, "jeanette"),
]

GAMEBANANA_MEMBER = 808304
GAMEBANANA = {760947: "u2roster", 749895: "ut99roster", 749140: "hebeny", 686114: "uc2", 233179: "uc2"}

GITHUB_REPOS = [
    ("urpackage-org/Unrealizer", "unrealizer", "Unrealizer"),
    ("urpackage-org/UrGLDrv", "urgldrv", "UrGLDrv"),
]

# Direct downloads from urPackage's own Cloudflare R2 storage. A small Worker on
# downloads.urpackage.net counts one download per visitor, file and day (resumed
# or split downloads count once) and publishes the totals here.
DIRECT_STATS = "https://downloads.urpackage.net/stats.json"
DIRECT_NAMES = {
    "u2roster": "Unreal II Characters for UT2004 (direct .zip)",
    "uc2": "Unreal Championship 2 Roster (direct .zip)",
    "ut3roster": "Unreal Tournament 3 Roster (direct .zip)",
    "ut99roster": "Unreal Tournament (1999) Roster (direct .zip)",
    "hebeny": "Hebeny (UC1 Memphis) (direct .zip)",
    "crow": "Mr. Crow & Harlequin for UT3 (direct .zip)",
    "cathode": "Cathode & Divisor for UT3 (direct .zip)",
    "robots": "UT99 Robots for UT3 v1.1 (direct .zip)",
}
# Files still stored on R2 but no longer linked from the site. They stay out of
# the public stats so the file list does not point at them.
UNLISTED_DIRECT = {"gow"}


def fetch(url, data=None, headers=None, encoding="utf-8"):
    h = {"User-Agent": UA, "Accept-Language": "en"}
    h.update(headers or {})
    req = urllib.request.Request(url, data=data, headers=h)
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode(encoding, "replace")


def num(s):
    return int(re.sub(r"[^\d]", "", s))


def get_nexus():
    ids = ",".join(f'{{gameDomain:"{g}",modId:{m}}}' for g, m, _ in NEXUS)
    q = f"query{{legacyModsByDomain(ids:[{ids}]){{nodes{{modId name downloads game{{domainName}}}}}}}}"
    body = json.dumps({"query": q}).encode()
    res = json.loads(fetch("https://api.nexusmods.com/v2/graphql", body, {"Content-Type": "application/json"}))
    by = {(n["game"]["domainName"], n["modId"]): n for n in res["data"]["legacyModsByDomain"]["nodes"]}
    out = []
    for g, m, p in NEXUS:
        n = by[(g, m)]
        out.append({"key": f"{g}/{m}", "name": n["name"], "project": p, "downloads": int(n["downloads"]),
                    "url": f"https://www.nexusmods.com/{g}/mods/{m}"})
    return out


def get_moddb():
    out = []
    for path, p in MODDB:
        url = "https://www.moddb.com" + path
        page = fetch(url)
        m = re.search(r"<h5>\s*Downloads\s*</h5>\s*<span[^>]*>\s*(?:<a[^>]*>)?\s*([\d,]+)", page)
        if not m:
            raise ValueError(f"no download count on {url}")
        t = re.search(r"<title>(.*?)</title>", page, re.S)
        name = html.unescape(t.group(1).split(" addon - ")[0].split(" file - ")[0].strip()) if t else path
        out.append({"key": path, "name": name, "project": p, "downloads": num(m.group(1)), "url": url})
    return out


def get_utzone():
    out = []
    for fid, p in UTZONE:
        url = f"https://www.utzone.de/forum/downloads.php?do=file&id={fid}"
        page = fetch(url, encoding="windows-1252")
        text = re.sub(r"<[^>]+>", " ", page)
        m = re.search(r"Downloads:\s*([\d.,]+)", text)
        if not m:
            raise ValueError(f"no download count on {url}")
        t = re.search(r"<title>(.*?)</title>", page, re.S)
        name = html.unescape(t.group(1).replace("UTzone.de - Downloads - ", "").strip()) if t else str(fid)
        out.append({"key": str(fid), "name": name, "project": p, "downloads": num(m.group(1)), "url": url})
    return out


def get_gamebanana():
    idx = json.loads(fetch(f"https://gamebanana.com/apiv11/Mod/Index?_nPage=1&_nPerpage=50&_aFilters[Generic_Submitter]={GAMEBANANA_MEMBER}"))
    out = []
    for rec in idx.get("_aRecords", []):
        mid = rec["_idRow"]
        prof = json.loads(fetch(f"https://gamebanana.com/apiv11/Mod/{mid}/ProfilePage"))
        out.append({"key": str(mid), "name": prof["_sName"], "project": GAMEBANANA.get(mid, "other"),
                    "downloads": int(prof.get("_nDownloadCount", 0)), "url": f"https://gamebanana.com/mods/{mid}"})
    if not out:
        raise ValueError("no GameBanana submissions returned")
    return out


def get_github():
    hdr = {"Accept": "application/vnd.github+json"}
    if os.environ.get("GITHUB_TOKEN"):
        hdr["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    out = []
    for repo, project, label in GITHUB_REPOS:
        rels = json.loads(fetch(f"https://api.github.com/repos/{repo}/releases?per_page=100", headers=hdr))
        total = sum(a["download_count"] for r in rels for a in r["assets"] if not a["name"].startswith("SHA256SUMS"))
        out.append({"key": repo, "name": f"{label} releases ({len(rels)} versions, binaries only)",
                    "project": project, "downloads": total, "url": f"https://github.com/{repo}/releases"})
    return out


def get_direct():
    res = json.loads(fetch(DIRECT_STATS))
    out = []
    for key, f in sorted(res["files"].items()):
        p = f.get("project", "other")
        if p in UNLISTED_DIRECT:
            continue
        name = DIRECT_NAMES.get(p, key.split("/")[-1])
        if key.endswith(".upbr"):
            name = name.replace("(direct .zip)", "(optional PBR pack)")
        out.append({"key": key, "name": name, "project": p,
                    "downloads": int(f["downloads"]), "url": "https://downloads.urpackage.net/" + key})
    if not out:
        raise ValueError("no direct download files listed")
    return out


# UTzone (a "not a bot" check) and ModDB (403 to GitHub's runners) are not
# scraped by the daily job. Their numbers are refreshed from a real browser:
#   update_downloads.py --browser-json FILE
# where FILE is {"utzone": {"2662": 2072, ...}, "moddb": {"/games/...": 41, ...}}
# (keys as in the lists above). That run touches only those sources.
BROWSER_ONLY = {"utzone", "moddb"}

SOURCES = [
    ("utzone", "UTzone.de", get_utzone),
    ("gamebanana", "GameBanana", get_gamebanana),
    ("moddb", "ModDB", get_moddb),
    ("nexus", "Nexus Mods", get_nexus),
    ("github", "GitHub Releases", get_github),
    ("direct", "urpackage.net", get_direct),
]


def main():
    dry = "--dry-run" in sys.argv
    prev = json.loads(OUT.read_text()) if OUT.exists() else {}
    prev_sources = {s["id"]: s for s in prev.get("sources", [])}
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    sources, failures = [], []
    browser = None
    if "--browser-json" in sys.argv:
        browser = json.loads(Path(sys.argv[sys.argv.index("--browser-json") + 1]).read_text())
    for sid, label, fn in SOURCES:
        keep = (sid in BROWSER_ONLY) != (browser is not None) or (browser is not None and sid not in browser)
        if keep:
            old = prev_sources.get(sid)
            if old:
                sources.append(old)
                print(f"kept {label}: {old['total']} (checked {old['checked_at']})")
            continue
        try:
            if browser is not None:
                fresh = {str(k): int(v) for k, v in browser[sid].items()}
                missing = [i["key"] for i in prev_sources[sid]["items"] if i["key"] not in fresh]
                if missing:
                    raise ValueError(f"browser data missing {missing}")
                items = [dict(i, downloads=fresh[i["key"]]) for i in prev_sources[sid]["items"]]
            else:
                items = fn()
            sources.append({"id": sid, "label": label, "items": items, "checked_at": now, "stale": False,
                            "method": "browser" if sid in BROWSER_ONLY else "auto",
                            "total": sum(i["downloads"] for i in items)})
            print(f"ok   {label}: {sources[-1]['total']}")
        except Exception as e:  # keep last good numbers
            failures.append(f"{label}: {e}")
            print(f"FAIL {label}: {e}", file=sys.stderr)
            old = prev_sources.get(sid)
            if old:
                old = dict(old, stale=True)
                sources.append(old)
    total = sum(s["total"] for s in sources)
    projects = {}
    for s in sources:
        for i in s["items"]:
            p = projects.setdefault(i["project"], {"id": i["project"], "name": PROJECTS.get(i["project"], i["project"]),
                                                    "total": 0, "by_source": {}})
            p["total"] += i["downloads"]
            p["by_source"][s["id"]] = p["by_source"].get(s["id"], 0) + i["downloads"]
    data = {
        "updated_at": now,
        "total": total,
        "sources": sources,
        "projects": sorted(projects.values(), key=lambda p: -p["total"]),
        "not_counted": [
            "Unreal Archive (no public download counts)",
            "UT99.org and OldUnreal forum posts (link to the files above)",
        ],
    }
    # Never let a partial scrape lower the public number.
    if prev.get("total") and total < prev["total"] and failures:
        print("total dropped while a source failed; keeping previous file", file=sys.stderr)
        sys.exit(1)
    print(f"total {total}")
    if not dry:
        OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    if failures and browser is not None or len(failures) == len(SOURCES) - len(BROWSER_ONLY):
        sys.exit(1)


if __name__ == "__main__":
    main()
