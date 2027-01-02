(() => {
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
  const lightboxDialog = lightbox ? lightbox.querySelector(".lightbox-dialog") : null;
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCompare = document.getElementById("lightbox-compare");
  const lightboxCompareBefore = document.getElementById("lightbox-compare-before");
  const lightboxCompareAfter = document.getElementById("lightbox-compare-after");
  const lightboxCompareRange = document.getElementById("lightbox-compare-range");
  const lightboxCompareLeft = document.getElementById("lightbox-compare-left");
  const lightboxCompareRight = document.getElementById("lightbox-compare-right");
  const lightboxRawStock = document.getElementById("lightbox-raw-stock");
  const lightboxRawUrgl = document.getElementById("lightbox-raw-urgl");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");
  const backgroundRegions = [
    document.querySelector(".skip-link"),
    document.getElementById("site-header"),
    document.getElementById("main-content"),
    document.getElementById("site-footer")
  ].filter(Boolean);
  let lastTrigger = null;

  const BLANK_IMG = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  const bindCompareSlider = (root) => {
    if (!root || root.dataset.compareBound) return;
    root.dataset.compareBound = "1";
    const range = root.querySelector(".compare-range");
    if (!range) return;

    const setPos = (pct) => {
      const clamped = Math.max(0, Math.min(100, Number(pct)));
      root.style.setProperty("--pos", `${clamped}%`);
      range.value = String(clamped);
    };

    const posFromClientX = (clientX) => {
      const rect = root.getBoundingClientRect();
      if (!rect.width) return 50;
      return ((clientX - rect.left) / rect.width) * 100;
    };

    range.addEventListener("input", () => setPos(range.value));

    let dragging = false;
    const onDown = (event) => {
      if (event.target.closest("[data-compare-zoom]")) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.pointerType !== "touch") event.preventDefault();
      dragging = true;
      root.classList.add("is-dragging");
      document.body.classList.add("is-compare-dragging");
      setPos(posFromClientX(event.clientX));
      if (typeof range.focus === "function") range.focus({ preventScroll: true });
      if (typeof root.setPointerCapture === "function" && event.pointerId !== undefined) {
        try { root.setPointerCapture(event.pointerId); } catch (_err) {}
      }
    };
    const onMove = (event) => {
      if (!dragging) return;
      setPos(posFromClientX(event.clientX));
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      root.classList.remove("is-dragging");
      document.body.classList.remove("is-compare-dragging");
    };

    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("lostpointercapture", onUp);
    setPos(range.value || 50);
  };

  document.querySelectorAll("[data-compare]").forEach(bindCompareSlider);

  const openLightbox = (src, alt, title, w, h, trigger) => {
    if (!lightbox || !lightboxImg || !lightboxTitle) return;
    lastTrigger = trigger || document.activeElement;
    if (lightboxDialog) lightboxDialog.classList.remove("is-compare");
    if (lightboxCompare) lightboxCompare.hidden = true;
    if (lightboxRawStock) lightboxRawStock.hidden = true;
    if (lightboxRawUrgl) lightboxRawUrgl.hidden = true;
    lightboxImg.hidden = false;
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

  const openCompareLightbox = (btn) => {
    if (!lightbox || !lightboxCompare || !lightboxCompareBefore || !lightboxCompareAfter || !lightboxTitle) return;
    lastTrigger = btn || document.activeElement;
    if (lightboxDialog) lightboxDialog.classList.add("is-compare");
    if (lightboxImg) lightboxImg.hidden = true;
    lightboxCompare.hidden = false;
    lightboxCompareBefore.src = BLANK_IMG;
    lightboxCompareAfter.src = BLANK_IMG;
    const beforeSrc = btn.getAttribute("data-before") || "";
    const afterSrc = btn.getAttribute("data-after") || "";
    const isZoomCrop = beforeSrc.includes("-zoom-") || afterSrc.includes("-zoom-");
    lightboxCompareBefore.width = isZoomCrop ? 1600 : 3840;
    lightboxCompareBefore.height = isZoomCrop ? 900 : 2160;
    lightboxCompareAfter.width = isZoomCrop ? 1600 : 3840;
    lightboxCompareAfter.height = isZoomCrop ? 900 : 2160;
    lightboxCompareBefore.src = beforeSrc;
    lightboxCompareAfter.src = afterSrc;
    if (lightboxRawStock) {
      lightboxRawStock.href = lightboxCompareBefore.src;
      lightboxRawStock.textContent = isZoomCrop ? "Crop Stock \u2197" : "4K Stock \u2197";
      lightboxRawStock.hidden = false;
    }
    if (lightboxRawUrgl) {
      lightboxRawUrgl.href = lightboxCompareAfter.src;
      lightboxRawUrgl.textContent = isZoomCrop ? "Crop UrGLDrv \u2197" : "4K UrGLDrv \u2197";
      lightboxRawUrgl.hidden = false;
    }
    lightboxCompareBefore.alt = btn.getAttribute("data-before-alt") || "Stock OpenGLDrv";
    lightboxCompareAfter.alt = btn.getAttribute("data-after-alt") || "UrGLDrv v0.3.8";
    if (lightboxCompareLeft) lightboxCompareLeft.textContent = btn.getAttribute("data-label-left") || (isZoomCrop ? "STOCK (2.4x CROP)" : "STOCK OPENGLDRV (4K)");
    if (lightboxCompareRight) lightboxCompareRight.textContent = btn.getAttribute("data-label-right") || (isZoomCrop ? "URGLDRV v0.3.8 (2.4x)" : "URGLDRV v0.3.8 (4K PBR)");
    const parentSlider = btn.closest("[data-compare]");
    const parentRange = parentSlider ? parentSlider.querySelector(".compare-range") : null;
    const startPos = parentRange ? parentRange.value : "50";
    lightboxCompare.style.setProperty("--pos", `${startPos}%`);
    if (lightboxCompareRange) {
      lightboxCompareRange.value = String(startPos);
      lightboxCompareRange.setAttribute(
        "aria-label",
        isZoomCrop
          ? "Drag to compare Stock OpenGLDrv vs UrGLDrv v0.3.8 (2.4x 4K crop)"
          : "Drag to compare Stock OpenGLDrv vs UrGLDrv v0.3.8 at full 4K"
      );
    }
    bindCompareSlider(lightboxCompare);
    lightboxTitle.textContent = btn.getAttribute("data-zoom-title") || "4K Interactive Comparison";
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
    if (lightboxDialog) lightboxDialog.classList.remove("is-compare");
    if (lightboxImg) {
      lightboxImg.src = BLANK_IMG;
      lightboxImg.hidden = false;
    }
    if (lightboxCompare) lightboxCompare.hidden = true;
    if (lightboxRawStock) lightboxRawStock.hidden = true;
    if (lightboxRawUrgl) lightboxRawUrgl.hidden = true;
    if (lightboxCompareBefore) lightboxCompareBefore.src = BLANK_IMG;
    if (lightboxCompareAfter) lightboxCompareAfter.src = BLANK_IMG;
    document.body.style.overflow = "";
    backgroundRegions.forEach((el) => {
      el.inert = false;
    });
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
  };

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

  document.querySelectorAll("[data-compare-zoom]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      openCompareLightbox(btn);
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

// Privacy-friendly click-to-play YouTube embeds (no YouTube scripts until clicked)
(() => {
  document.querySelectorAll(".yt-lite[data-yt-id]").forEach((box) => {
    const btn = box.querySelector(".yt-play-btn");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const id = box.getAttribute("data-yt-id");
      const title = box.getAttribute("data-yt-title") || "YouTube video";
      if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) return;
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      box.replaceChildren(iframe);
    });
  });
})();

// Copy buttons for "Link to urPackage" embed codes
(() => {
  document.querySelectorAll("[data-copy-code]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.getAttribute("data-copy-code"));
      if (!target || !navigator.clipboard) return;
      const orig = btn.textContent;
      navigator.clipboard.writeText(target.textContent.trim()).then(() => {
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = orig; }, 1600);
      }).catch(() => {});
    });
  });
})();

// Optional live Discord online counter (lights up automatically once Server Widget is enabled)
(() => {
  const pill = document.querySelector("[data-discord-widget]");
  if (!pill) return;
  const guildId = pill.getAttribute("data-discord-widget");
  if (!guildId || !/^\d+$/.test(guildId)) return;
  fetch(`https://discord.com/api/guilds/${guildId}/widget.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      if (typeof d.presence_count === "number") {
        pill.textContent = `${d.presence_count} ONLINE`;
        pill.hidden = false;
      }
    })
    .catch(() => {});
})();
