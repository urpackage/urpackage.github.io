/* Christmas 2026 Holiday FX ("Winter Arena HUD & Golden Solstice")
   Self-contained, reversible, zero external dependencies. */
(() => {
  'use strict';

  const STORAGE_KEY = 'upk-holiday-2026';
  const EXPIRY_DATE = new Date(2027, 0, 6); // Active through Jan 5, 2027 (local)
  const BULB_COLORS = ['hb-gold', 'hb-teal', 'hb-crimson', 'hb-evergreen'];
  const BULB_COUNT = 24;
  const SWIRL_RADIUS = 115;

  const params = new URLSearchParams(window.location.search);
  const queryOverride = params.get('holiday');
  if (queryOverride === '0') return;

  const forcePreview = queryOverride === '1';
  if (!forcePreview && new Date() >= EXPIRY_DATE) return;

  const root = document.documentElement;
  const motionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function readPref() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (_) {
      return null;
    }
  }

  function writePref(val) {
    try {
      localStorage.setItem(STORAGE_KEY, val);
    } catch (_) {}
  }

  function isLightTheme() {
    return root.getAttribute('data-theme') === 'light';
  }

  function isReducedMotion() {
    return !!(motionQuery && motionQuery.matches);
  }

  let enabled = forcePreview ? true : readPref() !== 'off';
  root.setAttribute('data-holiday', enabled ? 'on' : 'off');

  const SNOWFLAKE_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25l-16.4 9.5"/>' +
    '<path d="M12 8.8l2.8 1.6v3.2L12 15.2l-2.8-1.6v-3.2z"/>' +
    '<path d="M9.6 4.7L12 6.5l2.4-1.8M9.6 19.3L12 17.5l2.4 1.8"/>' +
    '</svg>';

  function buildWirePath() {
    let d = 'M0,1';
    for (let x = 0; x < 1200; x += 50) {
      d += ` Q${x + 25},8 ${x + 50},1`;
    }
    return d;
  }

  function buildLightsMarkup() {
    let bulbs = '';
    for (let i = 0; i < BULB_COUNT; i++) {
      const colorCls = BULB_COLORS[i % BULB_COLORS.length];
      const phaseCls = `hp-${i % 4}`;
      bulbs +=
        `<svg class="holiday-bulb ${colorCls} ${phaseCls}" viewBox="0 0 11 17" aria-hidden="true">` +
        '<rect class="hb-cap" x="3" y="0" width="5" height="3.5" rx="0.8"/>' +
        '<path fill="currentColor" d="M2.6 3.5h5.8l1.1 5.2L5.5 16 1.5 8.7z"/>' +
        '<path fill="#ffffff" fill-opacity="0.45" d="M4.1 4.6h1.5L5 9.8l-1.2-0.6z"/>' +
        '</svg>';
    }
    return (
      `<svg class="holiday-wire" viewBox="0 0 1200 10" preserveAspectRatio="none" aria-hidden="true">` +
      `<path d="${buildWirePath()}" fill="none" stroke="currentColor" stroke-width="1.6"/>` +
      '</svg>' +
      `<div class="holiday-bulbs">${bulbs}</div>`
    );
  }

  function syncToggleButton(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.setAttribute('aria-label', 'Holiday effects');
    btn.setAttribute('title', 'Holiday effects');
  }

  function injectDom() {
    if (document.getElementById('holiday-toggle')) return null;

    const themeBtn = document.getElementById('theme-toggle');
    const navInner = document.querySelector('.site-header .nav-inner');
    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'holiday-toggle';
    toggleBtn.className = 'theme-btn holiday-btn';
    toggleBtn.type = 'button';
    toggleBtn.innerHTML = SNOWFLAKE_SVG;
    syncToggleButton(toggleBtn);

    if (themeBtn && themeBtn.parentNode) {
      themeBtn.insertAdjacentElement('afterend', toggleBtn);
    } else if (navInner) {
      navInner.appendChild(toggleBtn);
    }

    const header =
      document.getElementById('site-header') ||
      document.querySelector('.site-header');
    if (header) {
      const lights = document.createElement('div');
      lights.className = 'holiday-lights';
      lights.setAttribute('aria-hidden', 'true');
      lights.innerHTML = buildLightsMarkup();
      header.appendChild(lights);
    }

    const heroKicker = document.querySelector('.hero .hero-content .hud-kicker');
    if (heroKicker && heroKicker.parentNode) {
      const badge = document.createElement('div');
      badge.className = 'holiday-badge';
      badge.innerHTML =
        SNOWFLAKE_SVG +
        '<span>SEASONAL // HAPPY HOLIDAYS <span class="hb-year">2026</span></span>';
      heroKicker.insertAdjacentElement('afterend', badge);
    }

    const aurora = document.createElement('div');
    aurora.className = 'holiday-aurora';
    aurora.setAttribute('aria-hidden', 'true');
    root.appendChild(aurora);

    const canvas = document.createElement('canvas');
    canvas.id = 'holiday-snow';
    canvas.setAttribute('aria-hidden', 'true');
    root.appendChild(canvas);

    return { toggleBtn, canvas };
  }

  function createEngine(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;

    const pointer = { x: -9999, y: -9999, active: false };
    const particles = [];
    const bursts = [];

    function targetParticleCount(w, h) {
      if (w < 640) return 34;
      if (w < 1024) return 54;
      return Math.min(88, Math.max(58, Math.round((w * h) / 21000)));
    }

    function makeParticle(randomY) {
      const roll = Math.random();
      const kind = roll < 0.20 ? 'ember' : roll < 0.54 ? 'crystal' : 'flake';
      const size =
        kind === 'crystal'
          ? 3.2 + Math.random() * 3.4
          : kind === 'ember'
          ? 2.2 + Math.random() * 2.4
          : 1.4 + Math.random() * 2.2;

      return {
        kind,
        x: Math.random() * (width || window.innerWidth),
        y: randomY ? Math.random() * (height || window.innerHeight) : -12 - Math.random() * 24,
        vx: 0,
        vy: 0,
        speedY:
          kind === 'ember'
            ? 14 + Math.random() * 20
            : 18 + Math.random() * 28,
        driftAmp: 6 + Math.random() * 14,
        driftFreq: 0.4 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.75,
        size,
        alpha: kind === 'ember' ? 0.52 + Math.random() * 0.42 : 0.36 + Math.random() * 0.48
      };
    }

    function syncParticlePool() {
      const count = targetParticleCount(width, height);
      while (particles.length < count) {
        particles.push(makeParticle(true));
      }
      if (particles.length > count) {
        particles.length = count;
      }
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      syncParticlePool();
      if (enabled && isReducedMotion()) {
        drawStatic();
      }
    }

    function getPalette(light) {
      if (light) {
        return {
          crystal: '13, 148, 136',
          flake: '13, 148, 136',
          ember: '217, 119, 6',
          emberCore: '217, 119, 6'
        };
      }
      return {
        crystal: '204, 251, 241',
        flake: '240, 253, 250',
        ember: '255, 182, 28',
        emberCore: '255, 222, 128'
      };
    }

    function drawCrystal(x, y, r, rot, colorRgb, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = `rgba(${colorRgb}, ${alpha})`;
      ctx.lineWidth = Math.max(0.9, r * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        const dx = Math.cos(a) * r;
        const dy = Math.sin(a) * r;
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
      }
      ctx.stroke();

      // Tiny frost facets on tips
      const tip = r * 0.62;
      const branch = r * 0.28;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const bx = Math.cos(a) * tip;
        const by = Math.sin(a) * tip;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a + 0.65) * branch, by + Math.sin(a + 0.65) * branch);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.65) * branch, by + Math.sin(a - 0.65) * branch);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawEmber(x, y, r, rot, pal, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5);
      glow.addColorStop(0, `rgba(${pal.emberCore}, ${alpha * 0.85})`);
      glow.addColorStop(0.45, `rgba(${pal.ember}, ${alpha * 0.32})`);
      glow.addColorStop(1, `rgba(${pal.ember}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Crisp 4-point arena glint
      ctx.fillStyle = `rgba(${pal.emberCore}, ${Math.min(1, alpha * 1.15)})`;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.25);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(r * 1.25, 0);
      ctx.lineTo(r * 0.35, r * 0.35);
      ctx.lineTo(0, r * 1.25);
      ctx.lineTo(-r * 0.35, r * 0.35);
      ctx.lineTo(-r * 1.25, 0);
      ctx.lineTo(-r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawFlake(x, y, r, colorRgb, alpha) {
      ctx.fillStyle = `rgba(${colorRgb}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    function renderFrame(dt) {
      ctx.clearRect(0, 0, width, height);
      const light = isLightTheme();
      const pal = getPalette(light);
      const wind = Math.sin(elapsed * 0.35) * 9;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += p.driftFreq * dt;
        p.rot += p.rotSpeed * dt;

        const sway = Math.cos(p.phase) * p.driftAmp;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < SWIRL_RADIUS * SWIRL_RADIUS) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / SWIRL_RADIUS) * 180 * dt;
            const nx = dx / dist;
            const ny = dy / dist;
            // Repel + gentle swirl
            p.vx += (nx * 0.85 - ny * 0.55) * force;
            p.vy += (ny * 0.85 + nx * 0.55) * force;
          }
        }

        const damp = Math.pow(0.06, dt);
        p.vx *= damp;
        p.vy *= damp;

        p.x += (wind + sway + p.vx) * dt;
        p.y += (p.speedY + p.vy) * dt;

        if (p.y > height + 16) {
          p.y = -14;
          p.x = Math.random() * width;
          p.vx = 0;
          p.vy = 0;
        } else if (p.y < -28) {
          p.y = height + 10;
        }

        if (p.x > width + 16) p.x = -14;
        else if (p.x < -16) p.x = width + 14;

        const shimmer = 0.82 + 0.18 * Math.sin(p.phase * 1.7);
        let alpha = p.alpha * shimmer;
        if (light) {
          alpha = Math.min(p.kind === 'ember' ? 0.44 : 0.38, alpha * 0.52);
        }

        if (p.kind === 'crystal') {
          drawCrystal(p.x, p.y, p.size, p.rot, pal.crystal, alpha);
        } else if (p.kind === 'ember') {
          drawEmber(p.x, p.y, p.size, p.rot, pal, alpha);
        } else {
          drawFlake(p.x, p.y, p.size, pal.flake, alpha);
        }
      }

      // Interactive toggle burst particles
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.age += dt;
        if (b.age >= b.life) {
          bursts.splice(i, 1);
          continue;
        }
        const drag = Math.pow(0.22, dt);
        b.vx *= drag;
        b.vy = b.vy * drag + 185 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.rotSpeed * dt;

        const lifeRatio = 1 - b.age / b.life;
        const alpha = light ? Math.min(0.44, lifeRatio * lifeRatio * 0.72) : lifeRatio * lifeRatio;
        if (b.isGold) {
          drawEmber(b.x, b.y, b.size, b.rot, pal, alpha);
        } else {
          drawCrystal(b.x, b.y, b.size * 1.15, b.rot, pal.crystal, alpha);
        }
      }
    }

    function drawStatic() {
      ctx.clearRect(0, 0, width, height);
      if (!enabled) return;
      const light = isLightTheme();
      const pal = getPalette(light);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const cap = light ? 0.30 : 0.35;
        const staticAlpha = Math.min(cap, p.alpha * (light ? 0.36 : 0.42));
        if (p.kind === 'crystal') {
          drawCrystal(p.x, p.y, p.size, p.rot, pal.crystal, staticAlpha);
        } else if (p.kind === 'ember') {
          drawEmber(p.x, p.y, p.size, p.rot, pal, Math.min(0.30, staticAlpha));
        } else {
          drawFlake(p.x, p.y, p.size, pal.flake, staticAlpha);
        }
      }
    }

    function tick(ts) {
      if (!enabled || document.hidden || isReducedMotion()) {
        rafId = 0;
        return;
      }
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      elapsed += dt;
      renderFrame(dt);
      rafId = window.requestAnimationFrame(tick);
    }

    function start() {
      if (!enabled) return;
      if (isReducedMotion()) {
        stop();
        drawStatic();
        return;
      }
      if (rafId || document.hidden) return;
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
    }

    function clear() {
      stop();
      bursts.length = 0;
      ctx.clearRect(0, 0, width, height);
    }

    function spawnBurst(cx, cy) {
      if (!enabled || isReducedMotion()) return;
      const count = 22;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 75 + Math.random() * 165;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          size: 2.3 + Math.random() * 2.5,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 5,
          age: 0,
          life: 0.72 + Math.random() * 0.42,
          isGold: i % 2 === 0
        });
      }
      start();
    }

    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
      },
      { passive: true }
    );

    root.addEventListener(
      'mouseleave',
      () => {
        pointer.active = false;
      },
      { passive: true }
    );

    window.addEventListener(
      'blur',
      () => {
        pointer.active = false;
      },
      { passive: true }
    );

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('themechange', () => {
      if (enabled && isReducedMotion()) drawStatic();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stop();
      } else if (enabled) {
        start();
      }
    });

    if (motionQuery) {
      const onMotionChange = () => {
        if (!enabled) return;
        if (isReducedMotion()) {
          stop();
          drawStatic();
        } else {
          start();
        }
      };
      if (motionQuery.addEventListener) {
        motionQuery.addEventListener('change', onMotionChange);
      } else if (motionQuery.addListener) {
        motionQuery.addListener(onMotionChange);
      }
    }

    resize();
    return { start, clear, spawnBurst };
  }

  function init() {
    const dom = injectDom();
    if (!dom) return;

    const engine = createEngine(dom.canvas);
    if (enabled && engine) {
      engine.start();
    }

    dom.toggleBtn.addEventListener('click', () => {
      enabled = !enabled;
      root.setAttribute('data-holiday', enabled ? 'on' : 'off');
      writePref(enabled ? 'on' : 'off');
      syncToggleButton(dom.toggleBtn);

      if (!engine) return;
      if (enabled) {
        const rect = dom.toggleBtn.getBoundingClientRect();
        engine.start();
        engine.spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        engine.clear();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
