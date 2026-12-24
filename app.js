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
