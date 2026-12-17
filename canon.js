/* The Unreal Canon: client-side search and engine filter.
   Every entry is already in the HTML; this only hides, counts and highlights. */
(() => {
  const root = document.documentElement;
  const header = document.getElementById("site-header");
  const consoleBar = document.getElementById("cn-console");
  const input = document.getElementById("cn-q");
  const hitsEl = document.getElementById("cn-hits");
  const emptyEl = document.getElementById("cn-empty");
  const chips = Array.from(document.querySelectorAll(".cn-chip"));
  const decks = Array.from(document.querySelectorAll(".cn-deck"));
  const groups = Array.from(document.querySelectorAll("[data-group]"));
  const navLinks = Array.from(document.querySelectorAll(".cn-rail a"));
  if (!input || !decks.length) return;

  // Keep the sticky console under the sticky site header, whatever their heights.
  const measure = () => {
    if (header) root.style.setProperty("--cn-top", header.offsetHeight + "px");
    if (consoleBar) root.style.setProperty("--cn-bar", consoleBar.offsetHeight + "px");
  };
  measure();
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(measure);
    if (header) ro.observe(header);
    if (consoleBar) ro.observe(consoleBar);
  } else {
    window.addEventListener("resize", measure);
  }

  const entries = Array.from(document.querySelectorAll(".cn-entry")).map((el) => {
    // Cloning a portrait can start a download even for off-screen entries.
    const text = Array.from(el.children)
      .filter(child => !child.classList.contains("cn-media"))
      .map(child => child.textContent).join(" ").toLowerCase();
    return {
      el,
      deck: el.dataset.deck,
      engines: (el.dataset.eng || "").split(" "),
      text,
    };
  });

  let engine = "";

  const clearMarks = () => {
    document.querySelectorAll("mark.cn-hit").forEach((m) => {
      m.replaceWith(document.createTextNode(m.textContent));
    });
    decks.forEach((d) => d.normalize());
  };

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const highlight = (el, terms) => {
    if (!terms.length) return;
    const re = new RegExp("(" + terms.map(escapeRe).join("|") + ")", "gi");
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest(".cn-entry-head, .cn-entry-foot, .cn-media") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let budget = 60; // keep huge entries cheap
    for (const node of nodes) {
      if (budget <= 0) break;
      const v = node.nodeValue;
      re.lastIndex = 0;
      if (!re.test(v)) continue;
      const frag = document.createDocumentFragment();
      let last = 0;
      v.replace(re, (m, _g, idx) => {
        frag.append(v.slice(last, idx));
        const mark = document.createElement("mark");
        mark.className = "cn-hit";
        mark.textContent = m;
        frag.append(mark);
        last = idx + m.length;
        budget--;
        return m;
      });
      frag.append(v.slice(last));
      node.replaceWith(frag);
    }
  };

  const apply = () => {
    const q = input.value.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    clearMarks();
    const perDeck = {};
    let hits = 0;
    const scored = [];
    for (const e of entries) {
      const engineOk = !engine || e.engines.includes(engine) || e.engines.includes("ALL");
      const textOk = terms.every((t) => e.text.includes(t));
      const show = engineOk && textOk;
      e.el.hidden = !show;
      if (show) {
        hits++;
        perDeck[e.deck] = (perDeck[e.deck] || 0) + 1;
        if (terms.length) scored.push(e);
      }
    }
    decks.forEach((d) => { d.hidden = !perDeck[d.dataset.deck]; });
    groups.forEach((g) => { g.hidden = !g.querySelector(".cn-entry:not([hidden])"); });
    navLinks.forEach((a) => {
      const n = perDeck[a.dataset.deck] || 0;
      const c = a.querySelector(".cn-navcount");
      if (c) c.textContent = n;
      a.parentElement.classList.toggle("is-empty", n === 0);
    });
    hitsEl.textContent = hits;
    emptyEl.hidden = hits > 0;
    scored.slice(0, 40).forEach((e) => highlight(e.el, terms));

    const url = new URL(window.location.href);
    if (q) url.searchParams.set("q", input.value.trim()); else url.searchParams.delete("q");
    if (engine) url.searchParams.set("engine", engine); else url.searchParams.delete("engine");
    history.replaceState(null, "", url);
  };

  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(apply, 140);
  });
  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { input.value = ""; apply(); }
    if (ev.key === "Enter") {
      ev.preventDefault();
      const first = entries.find((e) => !e.el.hidden);
      if (first) first.el.scrollIntoView({ block: "start" });
    }
  });

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      engine = chip.dataset.eng;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      apply();
    });
  });

  document.addEventListener("keydown", (ev) => {
    const tag = (ev.target.tagName || "").toLowerCase();
    if (ev.key === "/" && tag !== "input" && tag !== "textarea") {
      ev.preventDefault();
      input.focus();
      input.select();
    }
  });

  // Highlight the deck in view.
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((items) => {
      items.forEach((it) => {
        if (!it.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.deck === it.target.dataset.deck));
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    decks.forEach((d) => io.observe(d));
  }

  const params = new URLSearchParams(window.location.search);
  const startEngine = params.get("engine") || "";
  if (startEngine) {
    const chip = chips.find((c) => c.dataset.eng === startEngine);
    if (chip) chip.click();
  }
  if (params.get("q")) {
    input.value = params.get("q");
    apply();
  }

  // Face / Full-body shot switching + side-by-side lightbox.
  const setMediaShot = (media, shot) => {
    const src = shot === "body" ? media.dataset.body : media.dataset.face;
    if (!src) return;
    media.dataset.shot = shot;
    const img = media.querySelector(".cn-portrait");
    if (img) {
      img.src = src;
      framePortrait(img,media.closest("article").id,shot);
      img.alt = `${media.dataset.name || ""} ${shot === "body" ? "full body" : "face close-up"}`.trim();
    }
    media.querySelectorAll(".cn-shot-tab").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.shot === shot));
    });
  };

  document.querySelectorAll(".cn-media").forEach(media => {
    const img = media.querySelector(".cn-portrait");
    if (img) framePortrait(img,media.closest("article").id,media.dataset.shot);
  });
  const globalShotBtns = Array.from(document.querySelectorAll(".cn-shot-btn"));
  globalShotBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const shot = btn.dataset.shot === "body" ? "body" : "face";
      globalShotBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      document.querySelectorAll(".cn-media").forEach((m) => setMediaShot(m, shot));
    });
  });

  const lb = document.getElementById("cn-lightbox");
  const lbTitle = document.getElementById("cn-lb-title");
  const lbMeta = document.getElementById("cn-lb-meta");
  const lbFace = document.getElementById("cn-lb-face");
  const lbBody = document.getElementById("cn-lb-body");
  const lbClose = document.getElementById("cn-lb-close");

  document.addEventListener("click", (ev) => {
    const tab = ev.target.closest(".cn-shot-tab");
    if (tab) {
      const media = tab.closest(".cn-media");
      if (media) setMediaShot(media, tab.dataset.shot);
      return;
    }
    const trigger = ev.target.closest(".cn-portrait-btn");
    if (trigger && lb && typeof lb.showModal === "function") {
      ev.preventDefault();
      const media = trigger.closest(".cn-media");
      if (!media) return;
      if (lbTitle) lbTitle.textContent = media.dataset.name || "";
      if (lbMeta) lbMeta.textContent = media.dataset.meta || "";
      if (lbFace) {
        lbFace.src = media.dataset.face || "";
        lbFace.alt = `${media.dataset.name || ""} face close-up`.trim();
      }
      if (lbBody) {
        lbBody.src = media.dataset.body || "";
        lbBody.alt = `${media.dataset.name || ""} full body`.trim();
      }
      const id = media.closest("article").id;
      if (lbFace) inspectRender(lbFace, id, "face");
      if (lbBody) inspectRender(lbBody, id, "body");
      lb.showModal();
    }
  });

  if (lb) {
    if (lbClose) lbClose.addEventListener("click", () => lb.close());
    lb.addEventListener("click", (ev) => {
      if (ev.target === lb) lb.close();
    });
  }

  // Type the boot log in once, unless the reader prefers less motion.
  const log = document.getElementById("cn-boot-log");
  if (log && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const full = log.textContent;
    log.textContent = "";
    let i = 0;
    const step = () => {
      i += 3;
      log.textContent = full.slice(0, i);
      if (i < full.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
})();
