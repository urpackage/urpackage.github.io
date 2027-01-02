# urPackage Mod Hub

Static GitHub Pages site for **urPackage™** (`https://urpackage.net/`, also served at `urpackage.github.io`), showcasing:

- **[Unrealizer](https://github.com/urpackage-org/Unrealizer)** (`GPL-3.0-or-later`, v0.3.37): Classic Unreal Engine converter, 3D viewer, UT2004 character porter, and Character & Weapon Mixer
- **[UrGLDrv](https://github.com/urpackage-org/UrGLDrv)** (`MPL-2.0`, v0.3.8): Drop-in OpenGL 4.3+ Core renderer for UT2004 and UT99 on Windows and Linux, with stock parity, Neutral HDR, tunable bloom, `MenuPreviewPBR` studio Character Select lighting, and optional `TexturesPBR/` sidecar packs
- **Released UT2004 character packs:** Unreal II Characters for UT2004 (v1.1), Unreal Tournament (1999) Roster (v1.1), UT3 Characters for UT2004 (v1.4), Unreal Championship 2 Character Pack (FinalRev 5.5.3), and Hebeny (UC1 Memphis, v1.1)
- **Classic UT3 releases (2009–2010):** Mr. Crow & Harlequin, Cathode & Divisor, UT99 Robots v1.1, Nova Terra, Jeanette
- **Workshop WIPs** and community links (Discord, GitHub, Nexus Mods, ModDB, GameBanana, YouTube, X, Bluesky, Steam)
- **Commissions** (`commissions.html`): services, rates, honest scope, proof links and contact for paid UT2004/UT3 work
- **Download counter** in the hero: the combined download total across UTzone, GameBanana, ModDB, Nexus Mods and GitHub, read from `data/downloads.json`. A GitHub Action refreshes Nexus, GameBanana and GitHub daily (`scripts/update_downloads.py`); ModDB and UTzone block CI runners, so a separate daily browser run fills those. Add every new upload to the lists in `scripts/update_downloads.py`. Direct downloads from `downloads.urpackage.net` (Cloudflare R2) are counted by the `urpackage-downloads` Worker (one per visitor, file and day) and read from `https://downloads.urpackage.net/stats.json`; add new R2 files to `PROJECT` in that Worker.
- **For AI tools and search:** `llms.txt` (plain-text summary of the hub, packs, Unrealizer and commissions), `robots.txt` (all crawlers allowed), `sitemap.xml`, and schema.org JSON-LD on every page (Organization, Person, SoftwareApplication, released packs, commissions Service with rates). Update `llms.txt` and the JSON-LD when a pack, version or rate changes.
- **Mobile and speed:** fonts are self-hosted in `assets/fonts/` (SIL OFL), images are WebP with 640w/960w sizes in `srcset`, and the hero has a portrait crop for phones.
- **The Unreal Canon** (`canon.html`): searchable index of known and found Unreal characters, each linked to the urPackage pack that ports it and to the Liandri Archives. Edit `canon/characters.json` (or `canon/template.html`, `canon.css`, `canon.js`), then run `python3 scripts/build_canon.py`, which writes `canon.html`, `canon.md` and `data/canon.json`. Notes must be in our own words: never paste game bios, manuals, wiki text, Epic documentation or anything from game source, and keep technical how-to out of it.
- **Known Issues** (`known-issues.html`): open issues labeled `known-issue` in [urpackage-org/mod-packs-issues](https://github.com/urpackage-org/mod-packs-issues), grouped by pack. Built by `scripts/build_known_issues.py` (`.github/workflows/known-issues.yml`, every 6 hours), which writes the page block and `data/known-issues.json`. Change pack names or versions in its `PACKS` list. To add a pack, add a `pack: …` label in the issues repo, the dropdown option in its bug form and the map in its `label-pack.yml`.
- **Legal** (`legal.html`): fan content notice, "free, never for sale" policy, trademark and copyright lines, rights holder contact

## Local preview

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8765/`.

## Assets & Licensing

- Site layout and scripts cover the **urPackage** mod catalog and link directly to off-site downloads and [Unrealizer](https://github.com/urpackage-org/Unrealizer).
- Promotional banners and screenshots live in `assets/img/` as metadata-stripped web images derived from **urPackage** mod galleries and Unrealizer viewer captures.
- This repository contains no game files. Site text, code and original renders © Jared Fisher; game characters shown belong to their owners (see `legal.html`).
