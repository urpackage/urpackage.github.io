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
    "prototype": ("PRE-RELEASE", "Documented in a prototype, alpha, beta or cancelled project."),
    "ps2": ("PS2 BUILD", "Present in PlayStation 2 files. Playability varies."),
    "shipped": ("IN GAME", "Playable in the original release."),
    "bonus": ("BONUS PACK", "Added in an official bonus pack."),
    "console": ("CONSOLE ONLY", "Only in a console version."),
    "npc": ("NON-ROSTER", "In the game, but not a fighter you could pick."),
    "found": ("FOUND", "Cut or unused; found in the game files."),
}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def tri_text(c: dict) -> str:
    """PC and PS2 model counts where the original exists on that platform, else the shown model's count."""
    parts = [f"{label} {c[key]:,}" for label, key in (("PC", "pc_triangles"), ("PS2", "ps2_triangles")) if c.get(key)]
    if parts:
        return " · ".join(parts) + " triangles"
    return f'{c["triangles"]:,} triangles' if c.get("triangles") else ""


def build() -> int:
    cfg = json.loads((ROOT / "canon" / "characters.json").read_text(encoding="utf-8"))
    measurements = json.loads((ROOT / "canon/measurements.json").read_text())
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
                if c.get("key"):
                    cid = slug(d["id"] + "-" + c["key"])
                while cid in seen:
                    cid += "-2"
                seen.add(cid)
                c["id"], c["n"] = cid, n
                c["lore"] = LORE + quote_plus(re.sub(r"\s*\(.*?\)", "", c["name"]))
                face_img = f"assets/img/canon/{cid}-face.webp"
                body_img = f"assets/img/canon/{cid}-body.webp"
                c["face_img"] = face_img if (ROOT / face_img).is_file() else ""
                c["body_img"] = body_img if (ROOT / body_img).is_file() else ""
                portrait = f"assets/img/portraits/{cid}.png" if c.get("portrait_only") or (cid.startswith("uc2-") and (ROOT / f"assets/img/portraits/{cid}.png").is_file()) else ""
                if portrait and not (ROOT / portrait).is_file():
                    raise FileNotFoundError(portrait)
                c["portrait"] = portrait
                c.update(measurements.get(cid, {}))
                c["anim"] = c.get("anim", g.get("anim", ""))
                if c["anim"] == "Vertex" and c.get("pc_triangles") and c.get("ps2_triangles"):
                    c["anim"] = "Vertex (PC) · Skeletal (PS2)"
                flat.append({
                    "triangles": c.get("triangles"), "mesh": c.get("mesh"),
                    **({"pc_triangles": c["pc_triangles"]} if c.get("pc_triangles") else {}),
                    **({"ps2_triangles": c["ps2_triangles"]} if c.get("ps2_triangles") else {}),
                    "id": cid, "name": c["name"], "game": c.get("game", ""), "deck": d["id"],
                    "group": g["title"], "status": c["status"], "note": c.get("note", ""),
                    "original_animation": c["anim"],
                    **({"reuse": c["reuse"]} if c.get("reuse") else {}),
                    **({"pending": c["pending"]} if c.get("pending") else {}),
                    "ported_in": [{"title": packs[p]["title"], "url": packs[p]["url"]} for p in c["packs"]],
                    "url": f"{SITE}/canon.html#{cid}", "lore": c["lore"],
                    "portrait_image": f"{SITE}/{portrait}" if portrait else "",
                    "image": f"{SITE}/{portrait}" if c.get("portrait_only") else f"{SITE}/{c['face_img']}" if c["face_img"] else (f"{SITE}/{c['body_img']}" if c["body_img"] else ""),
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
                pack_label = "PENDING" if c.get("pending") else "PORTED"
                if c.get("pending"):
                    ported = esc(c["pending"])
                if c.get("reuse"):
                    pack_label, ported = "REUSES", esc(c["reuse"])
                if c.get("portrait_only"):
                    pack_label, ported = "SOURCE", "Portrait only"
                measure = tri_text(c) or "No verified mesh"
                filters = c["status"] + (" pending" if c.get("pending") else "")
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
                elif c["portrait"]:
                    pic = (f'<figure class="cn-original"><a href="{c["portrait"]}">'
                           f'<img loading="lazy" decoding="async" width="64" height="64" src="{c["portrait"]}" alt="{esc(c["name"])} original portrait"></a>'
                           '<figcaption>Original portrait · 64 × 64</figcaption></figure>')
                    measure = ""
                if c["body_img"]:
                    pic += f'<a class="cn-compare" href="compendium.html?pair={c["id"]}&amp;shot=body">Compare +</a>'
                if c["portrait"] and c["body_img"]:
                    note += (f'<a class="cn-icon-source" href="{c["portrait"]}"><img src="{c["portrait"]}" '
                             f'alt="{esc(c["name"])} Xbox portrait" width="64" height="64" loading="lazy" decoding="async">Original Xbox portrait</a>')
                body.append(
                    f'<article class="cn-entry hud-panel" id="{c["id"]}" data-deck="{d["id"]}" data-eng="{filters}">'
                    f'<header class="cn-entry-head"><span class="cn-entry-no">#{c["n"]:03d}</span>'
                    f'<span class="cn-eng cn-st-{c["status"]}" title="{esc(tip)}">{label}</span>'
                    f'<a class="cn-permalink" href="#{c["id"]}" aria-label="Link to {esc(c["name"])}">#</a></header>'
                    f'{pic}'
                    f'<h4 class="cn-entry-title">{esc(c["name"])}</h4>'
                    f'<p class="cn-meta">{game}<span aria-hidden="true"> · </span>{esc(g["title"])}</p>'
                    f'<p class="cn-measure">{measure}</p>{note}'
                    f'<dl class="cn-links"><dt>{pack_label}</dt><dd>{ported}</dd>'
                    + (f'<dt>ANIM</dt><dd title="How the original game animated this model">{esc(c["anim"])}</dd>' if c["anim"] else "") +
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
          f"> {len(flat)} known and found characters from the Unreal series, including pending additions. "
          f"Updated {updated}. Web version: {SITE}/canon.html\n",
          "Status: " + "; ".join(f"{v[0]} = {v[1]}" for v in STATUS.values()) + "\n",
          "Animation: how the original game animated the model. Vertex = per-frame vertex animation "
          "(Unreal, UT99 PC, Dreamcast and Bonus Pack 1). Skeletal = bones (UT99 PS2 and Bonus Pack 4, "
          "Unreal Championship 1 and 2, UT3). Triangles: for UT99 and Unreal characters, PC = the original PC "
          "model and PS2 = the PlayStation 2 model of the same body; other counts are for the model shown.\n",
          "Not affiliated with or endorsed by Epic Games. Characters belong to their owners. "
          "Lore links go to the Liandri Archives, a community wiki.\n"]
    for d in decks:
        md.append(f"\n## {d['title']}\n\n{d['blurb']}\n")
        for g in d["groups"]:
            md.append(f"\n### {g['title']}\n" + (f"\n{g['note']}\n" if g["note"] else ""))
            for c in g["chars"]:
                ported = ", ".join(f"[{packs[p]['title']}]({packs[p]['url']})" for p in c["packs"])
                pack_note = f"Pending release in {c['pending']}" if c.get("pending") else f"Ported in {ported}"
                if c.get("reuse"):
                    pack_note = f"Reuses {c['reuse']}"
                if c.get("portrait_only"):
                    pack_note = f"[Original portrait]({SITE}/{c['portrait']})"
                if tri_text(c):
                    pack_note += f" · {tri_text(c)}"
                if c["anim"]:
                    pack_note += f" · original animation: {c['anim']}"
                extra = f" {c['note']}" if c.get("note") else ""
                md.append(f"- **{c['name']}** ({STATUS[c['status']][0].lower()}).{extra} {pack_note}. "
                          f"[Entry]({SITE}/canon.html#{c['id']})")
    (ROOT / "canon.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"canon: {len(flat)} characters in {len(decks)} decks")
    return 0


if __name__ == "__main__":
    sys.exit(build())
