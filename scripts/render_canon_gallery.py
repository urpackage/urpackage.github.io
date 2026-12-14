#!/usr/bin/env python3
"""Render UP-branded face + full-body Unrealizer portraits for all Unreal Canon characters.

Reads:
  canon/characters.json
  /home/jaredf/Documents/Unrealizer/mod-pack-renders/*/manifest.json

Writes:
  work/canon-renders/<id>-{face,body}.png     (NAS-backed raw renders)
  assets/img/canon/<id>-{face,body}.webp      (600x800 web-ready portraits with UP lockup)
  work/canon-renders/manifest.json            (run report)

Never modifies any game install or reference folder.
"""
from __future__ import annotations

import argparse
import importlib.machinery
import importlib.util
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from PIL import Image


def _load_brand_mod():
    p = Path("/home/jaredf/Projects/urpackage-automation/bin/upk-brand-rebuild")
    loader = importlib.machinery.SourceFileLoader("upk_brand_rebuild", str(p))
    spec = importlib.util.spec_from_loader(loader.name, loader)
    mod = importlib.util.module_from_spec(spec)
    loader.exec_module(mod)
    return mod

ROOT = Path(__file__).resolve().parent.parent
UNREALIZER_BIN = Path("/home/jaredf/Projects/Unrealizer/target/release/unrealizer")
VIEWER_BIN = Path("/home/jaredf/Projects/Unrealizer/target/release/unrealizer-viewer")
LOGO_LOCKUP = Path("/home/jaredf/Projects/brand-assets/urpackage/logos/logo_lockup_transparent.png")
RENDER_ROOT = Path("/home/jaredf/Documents/Unrealizer/mod-pack-renders")
UT2004_DIR = Path("/home/jaredf/.local/share/Steam/steamapps/common/Unreal Tournament 2004")

PKG_SEARCH_DIRS = [
    UT2004_DIR / "Animations",
    UT2004_DIR / "Textures",
    UT2004_DIR / "System",
    UT2004_DIR / "StaticMeshes",
    Path("/home/jaredf/Projects/UT3 Characters for UT2004/work/07_release/relzip/Animations"),
    Path("/home/jaredf/Projects/UT3 Characters for UT2004/work/07_release/relzip/Textures"),
    Path("/home/jaredf/Projects/UT3 Characters for UT2004/work/07_release/relzip/System"),
    Path("/home/jaredf/Projects/UC2 Characters for UT2004/work/05_package/install/System"),
    Path("/home/jaredf/Projects/UC2 Characters for UT2004/work/05_package/install/Textures"),
    Path("/home/jaredf/Projects/UC1 Characters for UT2004/work/build/phase1"),
]

MANIFESTS = {
    "uc1": RENDER_ROOT / "01-hebeny-uc1/manifest.json",
    "uc2": RENDER_ROOT / "02-uc2-pack/manifest.json",
    "ut3": RENDER_ROOT / "03-ut3-pack/manifest.json",
    "ut99": RENDER_ROOT / "04-ut99-roster/manifest.json",
    "stock": RENDER_ROOT / "05-ut2004-stock/manifest.json",
    "stock_xan": RENDER_ROOT / "06-ut2004-stock-xan/manifest.json",
}

OVERRIDES = {
    "ut99-xan": ("ut99", "XanMkI"),
    "ut99-xan-mark-ii": ("ut99", "XanMkII"),
    "ut99-malcolm": ("ut99", "Malcom"),
    "unreal-skaarj-trooper": ("ut99", "SkaarjTrooper"),
    "unreal-nali-player": ("ut99", "NaliUnreal"),
    "uc2-security-bot-liandri-v1": ("uc2", "a Liandri v1 bot"),
    "crossover-xan-mark-i": ("ut99", "XanMkI"),
    "crossover-xan-mark-ii": ("ut99", "XanMkII"),
    "crossover-warboss": ("ut99", "WarBoss"),
    "crossover-mr-crow": ("stock", "Mr.Crow"),
    "crossover-harlequin": ("stock", "Harlequin"),
    "crossover-cathode": ("stock_xan", "Cathode"),
    "crossover-divisor": ("stock_xan", "Divisor"),
}

DECK_TO_SRCS = {
    "uc1": ["uc1"],
    "uc2": ["uc2"],
    "ut3": ["ut3"],
    "ut99": ["ut99"],
    "unreal": ["ut99"],
    "crossover": ["ut99", "stock", "stock_xan"],
}

SAMPLE_IDS = [
    "unreal-ash",
    "ut99-malcom",
    "uc1-hebeny",
    "uc2-anubis",
    "ut3-ariel",
    "crossover-mr-crow",
]


def _stamp_lockup_br(im: Image.Image, logo_rgba: Image.Image, size_frac: float = 0.065, opacity: float = 0.94) -> Image.Image:
    w, h = im.size
    lh = max(16, round(h * size_frac))
    lw = round(lh * logo_rgba.width / logo_rgba.height)
    lg = logo_rgba.resize((lw, lh), Image.Resampling.LANCZOS)
    if opacity < 1.0:
        r, g, b, a = lg.split()
        a = a.point(lambda v: round(v * opacity))
        lg = Image.merge("RGBA", (r, g, b, a))
    margin = round(w * 0.04)
    out = im.convert("RGBA")
    out.alpha_composite(lg, (w - lw - margin, h - lh - margin))
    return out.convert("RGB")


def _crop_head_and_shoulders(im: Image.Image) -> Image.Image:
    """Auto-frame a crisp 3:4 head-and-shoulders close-up from a studio portrait render."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    # Studio backdrop is a smooth dark radial gradient (~rgb(12..30)); character pixels have
    # either higher luminance or sharp local horizontal contrast.
    top_row = [px[x, 8] for x in range(w)]
    top_y = int(h * 0.24)
    found = False
    for y in range(int(h * 0.08), int(h * 0.65), 2):
        bg_l = px[8, y]
        bg_r = px[w - 9, y]
        hits = 0
        for x in range(int(w * 0.20), int(w * 0.80), 3):
            r, g, b = px[x, y]
            tr, tg, tb = top_row[x]
            br = max(tr, bg_l[0], bg_r[0])
            bg = max(tg, bg_l[1], bg_r[1])
            bb = max(tb, bg_l[2], bg_r[2])
            if (r - br) + (g - bg) + (b - bb) > 42:
                hits += 1
        if hits >= 5:
            top_y = y
            found = True
            break

    cx_sum = 0
    cx_cnt = 0
    band_end = min(h - 1, top_y + int(h * 0.30))
    if found:
        for y in range(top_y, band_end, 4):
            bg_l = px[8, y]
            bg_r = px[w - 9, y]
            for x in range(int(w * 0.15), int(w * 0.85), 4):
                r, g, b = px[x, y]
                tr, tg, tb = top_row[x]
                br = max(tr, bg_l[0], bg_r[0])
                bg = max(tg, bg_l[1], bg_r[1])
                bb = max(tb, bg_l[2], bg_r[2])
                if (r - br) + (g - bg) + (b - bb) > 42:
                    cx_sum += x
                    cx_cnt += 1
    cx = (cx_sum // cx_cnt) if cx_cnt >= 20 else (w // 2)
    cx = max(int(w * 0.38), min(int(w * 0.62), cx))

    crop_h = int(h * 0.56)
    crop_w = int(crop_h * 0.75)
    y0 = max(0, min(h - crop_h, top_y - int(crop_h * 0.10)))
    x0 = max(0, min(w - crop_w, cx - crop_w // 2))
    return rgb.crop((x0, y0, x0 + crop_w, y0 + crop_h))


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def split_ref(ref: str) -> tuple[str, str]:
    parts = [p for p in ref.strip().split(".") if p]
    if len(parts) < 2:
        return ("", ref.strip())
    return (parts[0], parts[-1])


def build_pkg_index() -> dict[str, dict[str, Path]]:
    idx: dict[str, dict[str, Path]] = {}
    for d in PKG_SEARCH_DIRS:
        if not d.is_dir():
            continue
        for f in d.iterdir():
            if not f.is_file():
                continue
            stem = f.stem.lower()
            ext = f.suffix.lower().lstrip(".")
            idx.setdefault(stem, {}).setdefault(ext, f)
    return idx


def resolve_pkg(idx: dict[str, dict[str, Path]], pkg_name: str, preferred_exts: tuple[str, ...]) -> Path | None:
    exts = idx.get(pkg_name.lower())
    if not exts:
        return None
    for ext in preferred_exts:
        if ext in exts:
            return exts[ext]
    return next(iter(exts.values()), None)


def build_canon_plan() -> list[dict]:
    by_src: dict[str, list[tuple[int, str, str, dict]]] = {}
    for src, p in MANIFESTS.items():
        rows = json.loads(p.read_text(encoding="utf-8"))
        by_src[src] = [(i, r.get("name", ""), slug(r.get("name", "")), r) for i, r in enumerate(rows, 1)]

    cfg = json.loads((ROOT / "canon/characters.json").read_text(encoding="utf-8"))
    seen: set[str] = set()
    plan: list[dict] = []
    for d in cfg["decks"]:
        for g in d["groups"]:
            for c in g["chars"]:
                cid = slug(f'{d["id"]}-{c["name"]}')
                while cid in seen:
                    cid += "-2"
                seen.add(cid)
                found = None
                if cid in OVERRIDES:
                    osrc, oname = OVERRIDES[cid]
                    for i, nm, s, r in by_src[osrc]:
                        if nm.lower() == oname.lower() or s == slug(oname):
                            found = (osrc, i, r)
                            break
                if not found:
                    base = re.sub(r"\s*\(.*?\)", "", c["name"]).strip()
                    cands = {
                        slug(c["name"]),
                        slug(base),
                        slug(c["name"].replace("'", "")),
                        slug(base.replace("'", "")),
                    }
                    for src in DECK_TO_SRCS[d["id"]]:
                        for i, nm, s, r in by_src[src]:
                            s_clean = re.sub(r"-(ut3|uc2|ut99|ps2|dc|u1)$", "", s)
                            if s in cands or s_clean in cands:
                                found = (src, i, r)
                                break
                        if found:
                            break
                if found:
                    src, idx_num, m = found
                    orbit = 180.0 if (src == "ut99" and 124 <= idx_num <= 150) else None
                    plan.append({
                        "id": cid,
                        "name": c["name"],
                        "deck": d["id"],
                        "src": src,
                        "src_idx": idx_num,
                        "orbit": orbit,
                        "manifest": m,
                    })
    return plan


class ViewerSession:
    def __init__(self, disp: str = ":96") -> None:
        self.disp = disp
        self.xvfb: subprocess.Popen | None = None
        self.viewer: subprocess.Popen | None = None
        self.addr = ""
        self.token = ""
        self.cfg_dir = Path(f"/tmp/canon-viewer-cfg-{os.getpid()}")
        self.bridge_file = Path(f"/tmp/canon-bridge-{os.getpid()}.json")

    def __enter__(self) -> "ViewerSession":
        shutil.rmtree(self.cfg_dir, ignore_errors=True)
        self.cfg_dir.mkdir(parents=True, exist_ok=True)
        if self.bridge_file.exists():
            self.bridge_file.unlink()
        self.xvfb = subprocess.Popen(
            ["Xvfb", self.disp, "-screen", "0", "1280x800x24", "-ac"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(0.6)
        env = os.environ.copy()
        env.pop("WAYLAND_DISPLAY", None)
        env["DISPLAY"] = self.disp
        env["WINIT_UNIX_BACKEND"] = "x11"
        env["XDG_CONFIG_HOME"] = str(self.cfg_dir)
        self.viewer = subprocess.Popen(
            [str(VIEWER_BIN), "--bridge-file", str(self.bridge_file)],
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        for _ in range(80):
            if self.bridge_file.exists():
                break
            time.sleep(0.2)
        if not self.bridge_file.exists():
            raise RuntimeError("unrealizer-viewer bridge file did not appear")
        info = json.loads(self.bridge_file.read_text(encoding="utf-8"))
        self.addr = info["addr"]
        self.token = info["token"]
        time.sleep(0.6)
        return self

    def cmd(self, payload: dict, timeout: float = 45.0) -> dict:
        host, port_s = self.addr.rsplit(":", 1)
        req = {"token": self.token, "command": payload}
        with socket.create_connection((host, int(port_s)), timeout=timeout) as s:
            s.sendall((json.dumps(req) + "\n").encode())
            buf = b""
            while not buf.endswith(b"\n"):
                chunk = s.recv(4096)
                if not chunk:
                    break
                buf += chunk
        return json.loads(buf.decode().strip()) if buf else {"ok": False, "error": "empty reply"}

    def __exit__(self, *_args) -> None:
        if self.viewer:
            self.viewer.terminate()
            try:
                self.viewer.wait(timeout=4)
            except subprocess.TimeoutExpired:
                self.viewer.kill()
        if self.xvfb:
            self.xvfb.terminate()
            try:
                self.xvfb.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.xvfb.kill()
        if self.bridge_file.exists():
            self.bridge_file.unlink()
        shutil.rmtree(self.cfg_dir, ignore_errors=True)


def render_character(
    sess: ViewerSession,
    idx_map: dict[str, dict[str, Path]],
    item: dict,
    raw_dir: Path,
    clean_dir: Path,
    web_dir: Path,
    brand,
    cfg: dict,
) -> dict:
    cid = item["id"]
    m = item["manifest"]
    mesh_pkg, mesh_obj = split_ref(m["mesh"])
    mesh_path = resolve_pkg(idx_map, mesh_pkg, ("ukx", "u"))
    if not mesh_path:
        return {"id": cid, "ok": False, "error": f"mesh pkg missing: {mesh_pkg}"}

    r_open = sess.cmd({"op": "open", "path": str(mesh_path), "object": mesh_obj})
    if not r_open.get("ok"):
        return {"id": cid, "ok": False, "error": f"open failed: {r_open.get('error')}"}

    mat_errors = []
    for slot, ref in m.get("assigned", []):
        pkg_n, obj_n = split_ref(ref)
        mat_path = resolve_pkg(idx_map, pkg_n, ("utx", "ukx", "u"))
        if not mat_path:
            mat_errors.append(f"slot {slot} missing pkg {pkg_n}")
            continue
        r_mat = sess.cmd({"op": "set_material", "slot": slot, "path": str(mat_path), "object": obj_n})
        if not r_mat.get("ok"):
            mat_errors.append(f"slot {slot} ({pkg_n}.{obj_n}): {r_mat.get('error')}")

    anim = m.get("anim")
    frame = float(m.get("frame", 0.0) or 0.0)
    if anim and anim != "bind_pose":
        sess.cmd({"op": "animation", "animation": anim, "playing": False, "frame": frame})

    scratch = Path("/tmp/canon-gltf") / cid
    shutil.rmtree(scratch, ignore_errors=True)
    scratch.mkdir(parents=True, exist_ok=True)
    try:
        r_exp = sess.cmd({"op": "export_gltf", "output_dir": str(scratch), "name": "char"})
        if not r_exp.get("ok"):
            return {"id": cid, "ok": False, "error": f"export_gltf: {r_exp.get('error')}", "mat_errors": mat_errors}
        gltf_path = Path((r_exp.get("data") or {})["gltf"])

        # 1. Face close-up: render 1200x1600 clean portrait, auto-frame head & shoulders, save clean + stamped
        face_raw = scratch / "face_raw.png"
        face_clean = clean_dir / f"{cid}-face.png"
        face_png = raw_dir / f"{cid}-face.png"
        face_webp = web_dir / f"{cid}-face.webp"
        cmd_face = [
            str(UNREALIZER_BIN), "render", str(gltf_path),
            "--style", "cinematic",
            "--width", "1200", "--height", "1600",
            "--supersample", "2",
            "--shot", "portrait",
            "--focal", "85",
            "--fstop", "2.2",
            "-o", str(face_raw),
        ]
        if item.get("orbit") is not None:
            cmd_face.extend(["--orbit", str(item["orbit"])])
        proc = subprocess.run(cmd_face, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not face_raw.exists():
            return {
                "id": cid,
                "ok": False,
                "error": f"render(face) rc={proc.returncode}: {(proc.stderr or proc.stdout).strip()[:300]}",
                "mat_errors": mat_errors,
            }
        with Image.open(face_raw) as im:
            cropped = _crop_head_and_shoulders(im).resize((900, 1200), Image.Resampling.LANCZOS)
            cropped.save(face_clean, "PNG", optimize=True)
            hi = brand.stamp_unrealizer_tag(cropped, cfg, badge_frac=0.068)
            hi.save(face_png, "PNG", optimize=True)
            hi.resize((600, 800), Image.Resampling.LANCZOS).save(face_webp, "WEBP", quality=90, method=6)

        # 2. Full-body shot: 900x1200 three-quarter clean + stamped
        body_clean = clean_dir / f"{cid}-body.png"
        body_png = raw_dir / f"{cid}-body.png"
        body_webp = web_dir / f"{cid}-body.webp"
        if body_clean.exists():
            body_clean.unlink()
        cmd_body = [
            str(UNREALIZER_BIN), "render", str(gltf_path),
            "--style", "cinematic",
            "--width", "900", "--height", "1200",
            "--supersample", "2",
            "--shot", "three-quarter",
            "--fstop", "2.8",
            "-o", str(body_clean),
        ]
        if item.get("orbit") is not None:
            cmd_body.extend(["--orbit", str(item["orbit"])])
        proc = subprocess.run(cmd_body, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not body_clean.exists():
            return {
                "id": cid,
                "ok": False,
                "error": f"render(body) rc={proc.returncode}: {(proc.stderr or proc.stdout).strip()[:300]}",
                "mat_errors": mat_errors,
            }
        with Image.open(body_clean) as im:
            hi_b = brand.stamp_unrealizer_tag(im.convert("RGB"), cfg, badge_frac=0.068)
            hi_b.save(body_png, "PNG", optimize=True)
            hi_b.resize((600, 800), Image.Resampling.LANCZOS).save(body_webp, "WEBP", quality=90, method=6)
    finally:
        shutil.rmtree(scratch, ignore_errors=True)

    return {"id": cid, "name": item["name"], "deck": item["deck"], "ok": True, "mat_errors": mat_errors}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sample", action="store_true", help="Render 6 sample characters (one per deck)")
    ap.add_argument("--all", action="store_true", help="Render all 226 model-backed Canon characters")
    ap.add_argument("--ids", help="Comma-separated canon ids to render")
    ap.add_argument("--resume", action="store_true", help="Skip characters whose face+body webps already exist")
    ap.add_argument("--chunk-size", type=int, default=35)
    args = ap.parse_args()

    if not (args.sample or args.all or args.ids):
        ap.error("Pass --sample, --all, or --ids")

    idx_map = build_pkg_index()
    plan = build_canon_plan()

    if args.sample:
        wanted = set(SAMPLE_IDS)
        work = [p for p in plan if p["id"] in wanted]
    elif args.ids:
        wanted = {x.strip() for x in args.ids.split(",") if x.strip()}
        work = [p for p in plan if p["id"] in wanted]
    else:
        work = plan

    raw_dir = ROOT / "work" / "canon-renders"
    clean_dir = ROOT / "work" / "canon-renders-clean"
    web_dir = ROOT / "assets" / "img" / "canon"
    raw_dir.mkdir(parents=True, exist_ok=True)
    clean_dir.mkdir(parents=True, exist_ok=True)
    web_dir.mkdir(parents=True, exist_ok=True)

    results: list[dict] = []
    if args.resume:
        todo = []
        for item in work:
            f_ok = (clean_dir / f"{item['id']}-face.png").exists() and (web_dir / f"{item['id']}-face.webp").exists()
            b_ok = (clean_dir / f"{item['id']}-body.png").exists() and (web_dir / f"{item['id']}-body.webp").exists()
            if f_ok and b_ok:
                results.append({"id": item["id"], "name": item["name"], "ok": True, "skipped": True})
            else:
                todo.append(item)
        work = todo

    brand = _load_brand_mod()
    cfg = brand.load_config()

    # Stage large NAS UC2 texture pack locally in /tmp if UC2 characters are in this batch
    uc2_cache = Path("/tmp/canon-uc2-cache")
    if any(item["deck"] == "uc2" for item in work):
        uc2_tex_src = Path("/home/jaredf/Projects/UC2 Characters for UT2004/work/05_package/install/Textures/T_CharacterSkins.utx")
        if uc2_tex_src.exists():
            uc2_cache.mkdir(parents=True, exist_ok=True)
            cached = uc2_cache / uc2_tex_src.name
            if not cached.exists() or cached.stat().st_size != uc2_tex_src.stat().st_size:
                print("Staging UC2 T_CharacterSkins.utx locally for fast renders...", flush=True)
                shutil.copy2(uc2_tex_src, cached)
            idx_map.setdefault("t_characterskins", {})["utx"] = cached

    print(f"Rendering {len(work)} characters ({len(results)} skipped)...", flush=True)
    for start in range(0, len(work), args.chunk_size):
        chunk = work[start : start + args.chunk_size]
        with ViewerSession(disp=":96") as sess:
            for offset, item in enumerate(chunk, start + 1):
                t0 = time.monotonic()
                res = render_character(sess, idx_map, item, raw_dir, clean_dir, web_dir, brand, cfg)
                dt = time.monotonic() - t0
                results.append(res)
                status = "OK" if res["ok"] else f"FAIL: {res.get('error')}"
                print(f"[{offset}/{len(work)}] {item['id']}: {status} ({dt:.1f}s)", flush=True)
                if res.get("mat_errors"):
                    print(f"   mat_errors={res['mat_errors']}", flush=True)

    report = raw_dir / ("sample_manifest.json" if args.sample else "manifest.json")
    report.write_text(json.dumps(results, indent=2), encoding="utf-8")
    ok_cnt = sum(1 for r in results if r.get("ok"))
    print(f"Done: {ok_cnt}/{len(results)} OK -> {report}")
    return 0 if ok_cnt == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
