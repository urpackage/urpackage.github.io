/* Day/night mode. Loaded in <head> (not deferred) so the right theme paints first.
   Default follows the visitor's system setting; a click on the toggle is remembered. */
(function () {
  'use strict';
  var KEY = 'theme', root = document.documentElement;
  var BG = { dark: '#090808', light: '#fbf7ef' };
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
  function stored() { try { var t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : null; } catch (e) { return null; } }
  function system() { return mq && mq.matches ? 'light' : 'dark'; }
  function apply(t) {
    root.setAttribute('data-theme', t);
    try { window.dispatchEvent(new Event('themechange')); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', BG[t]);
    var b = document.getElementById('theme-toggle');
    if (b) {
      var next = t === 'light' ? 'night' : 'day';
      b.setAttribute('aria-label', 'Switch to ' + next + ' mode');
      b.setAttribute('title', 'Switch to ' + next + ' mode');
    }
  }
  apply(stored() || system());
  if (mq) {
    var onSys = function () { if (!stored()) apply(system()); };
    mq.addEventListener ? mq.addEventListener('change', onSys) : mq.addListener(onSys);
  }
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('theme-toggle');
    if (!b) return;
    b.hidden = false;
    apply(root.getAttribute('data-theme'));
    b.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(KEY, t); } catch (e) {}
      apply(t);
    });
  });
})();
