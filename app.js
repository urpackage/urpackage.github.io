(() => {
  const SHOTS = [
    {
      id: "browser",
      src: "assets/img/unrealizer-browser.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.21 3D Asset Browser showing UT2004 MercFemaleB with skeleton overlay",
      kicker: "VIEWER // 01 OF 07",
      title: "3D Asset Browser & Studio Viewport",
      desc: "Scan Unreal installs from UE1 to UE5, filter by package or type, and open meshes, textures, sounds and scripts."
    },
    {
      id: "themes",
      src: "assets/img/unrealizer-themes.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer in Studio Light theme and Clay shading mode showing UT3 Krall with Theme menu open",
      kicker: "VIEWER // 02 OF 07",
      title: "UI Themes, Studio Backdrops & Clay Shading",
      desc: "Switch between five UI themes, seven viewport backdrops plus a custom color picker, four lighting rigs, a live brightness slider, and Clay shading to inspect mesh forms clearly."
    },
    {
      id: "character",
      src: "assets/img/unrealizer-character-mixer.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.21 Character Builder mixing UT2004 and UT3 parts into Necris Valkyrie",
      kicker: "VIEWER // 03 OF 07",
      title: "Character Part Mixer",
      desc: "Swap heads, torsos, arms, hands, legs and feet across games. Export glTF, install into UT2004, or save a .recipe.json to share."
    },
    {
      id: "weapon",
      src: "assets/img/unrealizer-weapon-mixer.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.21 Weapon Builder combining UT99, UT2004, and UT3 parts into Tri-Era Sniper",
      kicker: "VIEWER // 04 OF 07",
      title: "Weapon & Projectile Mixer",
      desc: "Combine bodies, barrels, stocks and grips from different games, pick a projectile, and tune fire modes."
    },
    {
      id: "map",
      src: "assets/img/unrealizer-map-builder.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.21 Map Builder starter room with ramp, lights, pickups, and player starts",
      kicker: "VIEWER // 05 OF 07",
      title: "Map Builder",
      desc: "Carve rooms, add static meshes from any supported game, place lights and player starts, and export .t3d and glTF."
    },
    {
      id: "photo",
      src: "assets/img/unrealizer-photo-mode.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.21 Photo Mode rendering Necris Valkyrie with Cinematic lighting, AgX tone mapping, and depth of field",
      kicker: "VIEWER // 06 OF 07",
      title: "Photo Mode",
      desc: "Render studio PNGs with three-point lighting, AgX tone mapping, depth of field, and ambient occlusion, or turntables with unrealizer render --orbit."
    },
    {
      id: "script",
      src: "assets/img/unrealizer-unrealscript.webp",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.21 UnrealScript workspace with MutLowGrav open and class outline",
      kicker: "VIEWER // 07 OF 07",
      title: "UnrealScript Workspace",
      desc: "Browse extracted script classes, follow inheritance trees, inspect default properties, and compile mutators through ucc make."
    }
  ];

  let activeIndex = 0;

  const tabs = Array.from(document.querySelectorAll(".tab-btn"));
  const tablist = document.querySelector(".viewer-tabs");
  const stagePanel = document.getElementById("viewer-stage");
  const stageImg = document.getElementById("stage-img");
  const stageKicker = document.getElementById("stage-kicker");
  const stageTitle = document.getElementById("stage-title");
  const stageDesc = document.getElementById("stage-desc");
  const prevBtn = document.getElementById("showcase-prev");
  const nextBtn = document.getElementById("showcase-next");
  const stageZoomBtn = document.getElementById("stage-zoom-btn");

  const setShot = (index, moveFocus = false) => {
    activeIndex = (index + SHOTS.length) % SHOTS.length;
    const shot = SHOTS[activeIndex];
    // 640w/960w copies sit next to each full-size shot; let phones pick the smaller one.
    const base = shot.src.replace(/\.webp$/, "");
    stageImg.srcset = `${base}-640w.webp 640w, ${base}-960w.webp 960w, ${shot.src} ${shot.width}w`;
    stageImg.src = shot.src;
    stageImg.width = shot.width;
    stageImg.height = shot.height;
    stageImg.alt = shot.alt;
    stageKicker.textContent = shot.kicker;
    stageTitle.textContent = shot.title;
    stageDesc.textContent = shot.desc;
    if (stageZoomBtn) {
      stageZoomBtn.setAttribute("aria-label", `Inspect full size: ${shot.title}`);
    }
    tabs.forEach((btn, idx) => {
      const selected = idx === activeIndex;
      btn.classList.toggle("is-active", selected);
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      btn.setAttribute("tabindex", selected ? "0" : "-1");
      if (selected && stagePanel) {
        stagePanel.setAttribute("aria-labelledby", btn.id);
      }
      if (selected && moveFocus) {
        btn.focus();
      }
    });
  };

  tabs.forEach((btn, idx) => {
    btn.addEventListener("click", () => setShot(idx));
  });

  if (tablist) {
    tablist.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setShot(activeIndex + 1, true);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setShot(activeIndex - 1, true);
      } else if (event.key === "Home") {
        event.preventDefault();
        setShot(0, true);
      } else if (event.key === "End") {
        event.preventDefault();
        setShot(SHOTS.length - 1, true);
      }
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", () => setShot(activeIndex - 1));
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => setShot(activeIndex + 1));
  }

  // Mobile nav toggle
  const navToggle = document.getElementById("nav-toggle");
  const siteNav = document.getElementById("site-nav");
  const closeNav = (returnFocus = false) => {
    if (!navToggle || !siteNav || !siteNav.classList.contains("is-open")) return;
    siteNav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    if (returnFocus) navToggle.focus();
  };

  if (navToggle && siteNav) {
    navToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      const open = siteNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => closeNav(false));
    });
    document.addEventListener("click", (event) => {
      if (!siteNav.contains(event.target) && event.target !== navToggle) {
        closeNav(false);
      }
    });
  }

  // Copy CLI button with HTTP fallback
  const copyTextWithFallback = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (!ok) {
      throw new Error("Copy failed");
    }
  };

  const copyBtn = document.getElementById("copy-cli-btn");
  if (copyBtn) {
    const defaultLabel = copyBtn.textContent;
    let resetTimer = null;
    copyBtn.addEventListener("click", async () => {
      const text = (copyBtn.dataset.copy || "").trim();
      if (resetTimer) window.clearTimeout(resetTimer);
      try {
        await copyTextWithFallback(text);
        copyBtn.textContent = "Copied commands";
      } catch (_err) {
        copyBtn.textContent = "Select & copy above";
      }
      resetTimer = window.setTimeout(() => {
        copyBtn.textContent = defaultLabel;
      }, 1800);
    });
  }

  // Lightbox modal with inert background & focus restoration
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");
  const backgroundRegions = [
    document.getElementById("site-header"),
    document.getElementById("main-content"),
    document.getElementById("site-footer")
  ].filter(Boolean);
  let lastTrigger = null;

  const BLANK_IMG = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  const openLightbox = (src, alt, title, w, h, trigger) => {
    if (!lightbox || !lightboxImg || !lightboxTitle) return;
    lastTrigger = trigger || document.activeElement;
    lightboxImg.src = BLANK_IMG;
    if (w) lightboxImg.width = Number(w);
    if (h) lightboxImg.height = Number(h);
    lightboxImg.alt = alt;
    lightboxImg.src = src;
    lightboxTitle.textContent = title;
    backgroundRegions.forEach((el) => {
      el.inert = true;
    });
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    if (lightboxClose) lightboxClose.focus();
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightboxImg.src = BLANK_IMG;
    document.body.style.overflow = "";
    backgroundRegions.forEach((el) => {
      el.inert = false;
    });
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
  };

  if (stageZoomBtn) {
    stageZoomBtn.addEventListener("click", () => {
      const shot = SHOTS[activeIndex];
      openLightbox(shot.src, shot.alt, shot.title, shot.width, shot.height, stageZoomBtn);
    });
  }

  document.querySelectorAll("[data-zoom-src]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openLightbox(
        btn.getAttribute("data-zoom-src"),
        btn.getAttribute("data-zoom-alt") || "",
        btn.getAttribute("data-zoom-title") || "Preview",
        btn.getAttribute("data-zoom-w"),
        btn.getAttribute("data-zoom-h"),
        btn
      );
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
  }
  document.querySelectorAll("[data-close-lightbox]").forEach((el) => {
    el.addEventListener("click", closeLightbox);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (lightbox && !lightbox.hidden) {
        closeLightbox();
      } else {
        closeNav(true);
      }
    }
  });
})();

// Download counter: reads data/downloads.json, refreshed daily by
// .github/workflows/download-stats.yml. The HTML keeps the last known
// numbers so the hero still reads right if this fetch fails.
(() => {
  const totalEl = document.querySelector("[data-dl-total]");
  if (!totalEl) return;
  const fmt = (n) => Number(n).toLocaleString("en-US");
  fetch("data/downloads.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      if (!d || !d.total) return;
      totalEl.textContent = fmt(d.total);
      const parts = [...d.sources]
        .sort((a, b) => b.total - a.total)
        .map((s) => `${s.label} ${fmt(s.total)}`);
      const bd = document.querySelector("[data-dl-breakdown]");
      if (bd) bd.textContent = parts.join(" · ");
      const up = document.querySelector("[data-dl-updated]");
      if (up && d.updated_at) {
        const day = new Date(d.updated_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        up.textContent = `Public counters, every release and older build included. Updated ${day}.`;
      }
    })
    .catch(() => {});
})();
