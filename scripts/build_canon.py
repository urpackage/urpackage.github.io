#!/usr/bin/env python3
"""Build the Unreal Canon character index from canon/characters.json.

Run from the repo root:  python3 scripts/build_canon.py

Reads   canon/characters.json   decks > groups > characters (edit this by hand)
        canon/template.html
        assets/img/canon/<id>-face.webp  optional face close-up render (600x800)
        assets/img/canon/<id>-body.webp  optional full-body render (600x800)
Writes  canon.html        every character pre-rendered, so it reads without JS
        data/canon.json   flat index for scripts and AI tools
        canon.md          the whole index as one Markdown file (LLMs, grep)

Text here is written fresh in our own words. Never paste game bios, manual
text, wiki articles or anything from Epic documentation or game source.
Standard library only.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote_plus

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://urpackage.net"
LORE = "https://liandri.beyondunreal.com/Special:Search?search="

STATUS = {
    "shipped": ("IN GAME", "Playable in the original release."),
    "bonus": ("BONUS PACK", "Added in an official bonus pack."),
    "console": ("CONSOLE ONLY", "Only in a console version."),
    "npc": ("NON-ROSTER", "In the game, but not a fighter you could pick."),
    "found": ("FOUND", "Cut or unused; found in the game files."),
    "variant": ("VARIANT", "An urPackage variant built from original parts."),
}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def build() -> int:
    cfg = json.loads((ROOT / "canon" / "characters.json").read_text(encoding="utf-8"))
    packs, decks = cfg["packs"], cfg["decks"]
    updated = cfg["updated"]
    seen: set[str] = set()
    flat = []
    n = 0
    for d in decks:
        d["count"] = 0
        for g in d["groups"]:
            for c in g["chars"]:
                n += 1
                d["count"] += 1
                cid = slug(f'{d["id"]}-{c["name"]}')
                while cid in seen:
                    cid += "-2"
                seen.add(cid)
                c["id"], c["n"] = cid, n
                c["lore"] = LORE + quote_plus(re.sub(r"\s*\(.*?\)", "", c["name"]))
                face_img = f"assets/img/canon/{cid}-face.webp"
                body_img = f"assets/img/canon/{cid}-body.webp"
                c["face_img"] = face_img if (ROOT / face_img).is_file() else ""
                c["body_img"] = body_img if (ROOT / body_img).is_file() else ""
                flat.append({
                    "id": cid, "name": c["name"], "game": c.get("game", ""), "deck": d["id"],
                    "group": g["title"], "status": c["status"], "note": c.get("note", ""),
                    "ported_in": [{"title": packs[p]["title"], "url": packs[p]["url"]} for p in c["packs"]],
                    "url": f"{SITE}/canon.html#{cid}", "lore": c["lore"],
                    "image": f"{SITE}/{c['face_img']}" if c["face_img"] else (f"{SITE}/{c['body_img']}" if c["body_img"] else ""),
                    "face_image": f"{SITE}/{c['face_img']}" if c["face_img"] else "",
                    "body_image": f"{SITE}/{c['body_img']}" if c["body_img"] else "",
                })

    # ---- canon.html
    nav, body = [], []
    for d in decks:
        nav.append(f'<li><a href="#deck-{d["id"]}" data-deck="{d["id"]}"><span class="cn-code">{esc(d["code"])}</span>'
                   f'<span class="cn-navname">{esc(d["title"])}</span>'
                   f'<span class="cn-navcount">{d["count"]}</span></a></li>')
        body.append(f'<section class="cn-deck" id="deck-{d["id"]}" aria-labelledby="deck-{d["id"]}-h" data-deck="{d["id"]}">')
        body.append(f'<header class="cn-deck-head"><span class="cn-code">{esc(d["code"])} // {d["count"]} ENTRIES</span>'
                    f'<h2 id="deck-{d["id"]}-h">{esc(d["title"])}</h2>'
                    f'<p class="cn-deck-blurb">{esc(d["blurb"])}</p></header>')
        for g in d["groups"]:
            body.append(f'<div class="cn-group" data-group><h3 class="cn-group-title"><span class="cn-code">//</span> {esc(g["title"])}</h3>')
            if g["note"]:
                body.append(f'<p class="cn-group-intro">{esc(g["note"])}</p>')
            body.append('<div class="cn-grid">')
            for c in g["chars"]:
                label, tip = STATUS[c["status"]]
                ported = " ".join(
                    f'<a href="{esc(packs[p]["url"])}" target="_blank" rel="noopener noreferrer">{esc(packs[p]["title"])}</a>'
                    for p in c["packs"])
                note = f'<p class="cn-note">{esc(c["note"])}</p>' if c.get("note") else ""
                game = esc(c.get("game", ""))
                pic = ""
                if c["face_img"] and c["body_img"]:
                    pic = (
                        f'<div class="cn-media" data-shot="face" data-face="{c["face_img"]}" data-body="{c["body_img"]}" '
                        f'data-name="{esc(c["name"])}" data-meta="{game} · {esc(g["title"])}">'
                        f'<a class="cn-portrait-btn" href="{c["body_img"]}" aria-label="Inspect {esc(c["name"])} face and full body renders">'
                        f'<img class="cn-portrait" src="{c["face_img"]}" alt="{esc(c["name"])} face close-up" width="600" height="800" loading="lazy" decoding="async">'
                        f'</a>'
                        f'<div class="cn-shot-tabs" role="group" aria-label="Shot view for {esc(c["name"])}">'
                        f'<button type="button" class="cn-shot-tab" data-shot="face" aria-pressed="true">FACE</button>'
                        f'<button type="button" class="cn-shot-tab" data-shot="body" aria-pressed="false">BODY</button>'
                        f'</div></div>'
                    )
                elif c["face_img"] or c["body_img"]:
                    only = c["face_img"] or c["body_img"]
                    pic = f'<img class="cn-portrait" src="{only}" alt="{esc(c["name"])}" width="600" height="800" loading="lazy" decoding="async">'
                body.append(
                    f'<article class="cn-entry hud-panel" id="{c["id"]}" data-deck="{d["id"]}" data-eng="{c["status"]}">'
                    f'<header class="cn-entry-head"><span class="cn-entry-no">#{c["n"]:03d}</span>'
                    f'<span class="cn-eng cn-st-{c["status"]}" title="{esc(tip)}">{label}</span>'
                    f'<a class="cn-permalink" href="#{c["id"]}" aria-label="Link to {esc(c["name"])}">#</a></header>'
                    f'{pic}'
                    f'<h4 class="cn-entry-title">{esc(c["name"])}</h4>'
                    f'<p class="cn-meta">{game}<span aria-hidden="true"> · </span>{esc(g["title"])}</p>'
                    f'{note}'
                    f'<dl class="cn-links"><dt>PORTED</dt><dd>{ported}</dd>'
                    f'<dt>LORE</dt><dd><a href="{esc(c["lore"])}" target="_blank" rel="noopener noreferrer">Liandri Archives</a></dd></dl>'
                    f'</article>')
            body.append("</div></div>")
        body.append("</section>")
    rare = sum(1 for c in flat if c["status"] in ("found", "console", "npc"))
    tpl = (ROOT / "canon" / "template.html").read_text(encoding="utf-8")
    page = (tpl.replace("{{NAV}}", "\n".join(nav))
               .replace("{{DECKS}}", "\n".join(body))
               .replace("{{COUNT}}", str(len(flat)))
               .replace("{{RARE}}", str(rare))
               .replace("{{DECK_COUNT}}", str(len(decks)))
               .replace("{{UPDATED}}", updated))
    (ROOT / "canon.html").write_text(page, encoding="utf-8")

    # ---- data/canon.json
    (ROOT / "data" / "canon.json").write_text(
        json.dumps({"updated": updated, "count": len(flat), "statuses": {k: v[1] for k, v in STATUS.items()},
                    "characters": flat}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    # ---- canon.md
    md = ["# urPackage Unreal Canon: character index\n",
          f"> {len(flat)} known and found characters from the Unreal series, each one ported by urPackage. "
          f"Updated {updated}. Web version: {SITE}/canon.html\n",
          "Status: " + "; ".join(f"{v[0]} = {v[1]}" for v in STATUS.values()) + "\n",
          "Not affiliated with or endorsed by Epic Games. Characters belong to their owners. "
          "Lore links go to the Liandri Archives, a community wiki.\n"]
    for d in decks:
        md.append(f"\n## {d['title']}\n\n{d['blurb']}\n")
        for g in d["groups"]:
            md.append(f"\n### {g['title']}\n" + (f"\n{g['note']}\n" if g["note"] else ""))
            for c in g["chars"]:
                ported = ", ".join(f"[{packs[p]['title']}]({packs[p]['url']})" for p in c["packs"])
                extra = f" {c['note']}" if c.get("note") else ""
                md.append(f"- **{c['name']}** ({STATUS[c['status']][0].lower()}).{extra} Ported in: {ported}. "
                          f"[Entry]({SITE}/canon.html#{c['id']})")
    (ROOT / "canon.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"canon: {len(flat)} characters in {len(decks)} decks")
    return 0


if __name__ == "__main__":
    sys.exit(build())
