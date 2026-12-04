(() => {
  const SHOTS = [
    {
      id: "browser",
      src: "assets/img/unrealizer-browser.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 3D Asset Browser in the Slate theme showing MercFemaleB with skeleton overlay",
      kicker: "VIEWER // 01 OF 07",
      title: "3D Asset Browser & Studio Viewport",
      desc: "Scan classic Unreal installs, filter assets by package or type, double-click textures, audio, or scripts to open them, and inspect meshes clearly on the bright Studio Grey backdrop."
    },
    {
      id: "themes",
      src: "assets/img/unrealizer-themes.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 in Studio Light theme and Clay shading mode showing UT3 Krall with Theme menu open",
      kicker: "VIEWER // 02 OF 07",
      title: "UI Themes, Studio Backdrops & Clay Shading",
      desc: "Switch between five UI themes, seven viewport backdrops plus a custom color picker, four lighting rigs, a live brightness slider, and Clay shading to inspect mesh forms clearly."
    },
    {
      id: "character",
      src: "assets/img/unrealizer-character-mixer.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 Character Mixer combining MercFemaleB and EgyptFemaleA parts on a Studio Grey backdrop",
      kicker: "VIEWER // 03 OF 07",
      title: "Character Part Mixer",
      desc: "Swap heads, torsos, arms, hands, legs, and feet across packages inside the 3D viewer, then export glTF or tiny .recipe.json files to share."
    },
    {
      id: "weapon",
      src: "assets/img/unrealizer-weapon-mixer.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 Weapon Mixer combining UE1 UPak weapon parts and UPakRocket projectile",
      kicker: "VIEWER // 04 OF 07",
      title: "Weapon & Projectile Mixer",
      desc: "Combine bodies, barrels, stocks, and grips, attach custom projectiles, tune fire modes, and export ready-to-use UnrealScript mutators."
    },
    {
      id: "map",
      src: "assets/img/unrealizer-map-builder.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 Map Builder showing DM-Kitbash starter arena with selected Ramp brush",
      kicker: "VIEWER // 05 OF 07",
      title: "Map Builder",
      desc: "Carve rooms, drop static meshes from any classic Unreal game, place lights and player starts, and export .t3d and glTF levels."
    },
    {
      id: "photo",
      src: "assets/img/unrealizer-photo-mode.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 Photo Mode previewing MercFemaleB with Neon lighting and outline glow",
      kicker: "VIEWER // 06 OF 07",
      title: "Showcase Photo Mode",
      desc: "Stage turntable frames, switch lighting styles, and capture crisp showcase PNG renders right from the viewer or CLI."
    },
    {
      id: "script",
      src: "assets/img/unrealizer-unrealscript.jpg",
      width: 1280,
      height: 800,
      alt: "Unrealizer 0.3.5 UnrealScript workspace in Warm Paper theme showing MutLowGrav mutator code",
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
