// urPackage download counter for downloads.urpackage.net.
// Serves files from the R2 bucket and counts one download per visitor, file and day.
// Public counts: https://downloads.urpackage.net/stats.json
const PROJECT = {
  "ut2004/u2-roster/U2Chars_UT2004_v1.0.zip": "u2roster",
  "ut2004/uc2-roster/uc2_finalrev552.zip": "uc2",
  "ut2004/ut3-roster/UT3Chars_UT2004.2.zip": "ut3roster",
  "ut2004/ut99-roster/ut99chars_ut2004.zip": "ut99roster",
  "ut2004/hebeny/UC1Hebeny_UT2004.zip": "hebeny",
  "ut2004/gow-marcus-dom/urPackage_GoW-Marcus-Dom_UT2004_beta-v1.0.zip": "gow",
  "ut3/mr-crow-harlequin/urPackage_MrCrow-Harlequin_UT3_v1.2_original.zip": "crow",
  "ut3/cathode-divisor/urPackage_Cathode-Divisor_UT3_v1.0_original.zip": "cathode",
  "ut3/ut99-robots/urPackage_UT99-Robots_UT3_v1.1_original.zip": "robots",
  "ut2004/u2-roster/U2Chars_UT2004_v1.1.zip": "u2roster",
  "ut2004/uc2-roster/UC2_FinalRev5.5.3.zip": "uc2",
  "ut2004/ut3-roster/UT3Chars_UT2004_v1.3.zip": "ut3roster",
  "ut2004/ut3-roster/UT3Chars_UT2004_v1.4.zip": "ut3roster",
  "ut2004/ut3-roster/pbr/UT3Chars_PBR_Ironguard.upbr": "ut3roster",
  "ut2004/ut3-roster/pbr/UT3Chars_PBR_Krall.upbr": "ut3roster",
  "ut2004/ut3-roster/pbr/UT3Chars_PBR_Liandri.upbr": "ut3roster",
  "ut2004/ut3-roster/pbr/UT3Chars_PBR_Necris.upbr": "ut3roster",
  "ut2004/ut3-roster/pbr/UT3Chars_PBR_TwinSouls.upbr": "ut3roster",
  "ut2004/ut99-roster/UT99Chars_UT2004.zip": "ut99roster",
  "ut2004/hebeny/UC1Hebeny_UT2004_v1.2.zip": "hebeny",
  "ut2004/hebeny/UC1Hebeny_PBR.upbr": "hebeny",
};
const CORS = { "access-control-allow-origin": "*" };

async function count(env, key, ip) {
  const day = new Date().toISOString().slice(0, 10);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${env.SALT}|${day}|${ip}|${key}`));
  const v = [...new Uint8Array(buf).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
  await env.DB.prepare("INSERT OR IGNORE INTO dl (day, key, visitor) VALUES (?, ?, ?)").bind(day, key, v).run();
}

async function stats(env) {
  const { results } = await env.DB.prepare("SELECT key, COUNT(*) AS n FROM dl GROUP BY key").all();
  const files = {};
  for (const k of Object.keys(PROJECT)) files[k] = { project: PROJECT[k], downloads: 0 };
  for (const r of results) files[r.key] = { project: PROJECT[r.key] || "other", downloads: r.n };
  const total = Object.values(files).reduce((a, f) => a + f.downloads, 0);
  return new Response(JSON.stringify({ updated_at: new Date().toISOString(), total, files }, null, 2), {
    headers: { ...CORS, "content-type": "application/json", "cache-control": "public, max-age=300" },
  });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const key = decodeURIComponent(url.pathname.slice(1));
    if (key === "stats.json") return stats(env);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    if (!key) return new Response("Not found", { status: 404 });
    const obj = req.method === "HEAD"
      ? await env.B.head(key)
      : await env.B.get(key, { range: req.headers, onlyIf: req.headers });
    if (obj === null) return new Response("Not found", { status: 404 });
    const h = new Headers();
    obj.writeHttpMetadata(h);
    h.set("etag", obj.httpEtag);
    h.set("accept-ranges", "bytes");
    h.set("content-disposition", `attachment; filename="${key.split("/").pop()}"`);
    if (req.method === "HEAD") { h.set("content-length", String(obj.size)); return new Response(null, { headers: h }); }
    if (!("body" in obj)) return new Response(null, { status: 304, headers: h }); // precondition hit
    const range = req.headers.get("range");
    let status = 200;
    if (range && obj.range) {
      const off = obj.range.offset ?? (obj.range.suffix !== undefined ? obj.size - obj.range.suffix : 0);
      const len = obj.range.length ?? obj.size - off;
      h.set("content-range", `bytes ${off}-${off + len - 1}/${obj.size}`);
      h.set("content-length", String(len));
      status = 206;
      // A resumed or split download only counts on its first chunk.
      if (off === 0 && PROJECT[key]) ctx.waitUntil(count(env, key, req.headers.get("cf-connecting-ip") || ""));
    } else {
      h.set("content-length", String(obj.size));
      if (PROJECT[key]) ctx.waitUntil(count(env, key, req.headers.get("cf-connecting-ip") || ""));
    }
    return new Response(obj.body, { status, headers: h });
  },
};
