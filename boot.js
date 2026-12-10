/**
 * Israel TV+ loader.
 *
 * Live updates: the installed apps (LG webOS, Samsung, Android, Windows, Mac/Linux) carry the whole app, but when
 * the published site (GitHub Pages) has a newer build, they load the screen, code and channel list from there,
 * so a new release reaches every TV without reinstalling. app.js checks version.json, pre-downloads the new
 * build and records it in localStorage ("itv_live"); the next start loads it from here.
 *
 * Safety: a build that fails to load or never finishes starting is marked bad and the installed copy is used.
 * The https site itself always loads its own files (they are the published build).
 */
(function () {
  'use strict';
  var REMOTE = 'https://hurihaba-beep.github.io/israel-tv-plus/';
  var BUILD = window.ITV_BUILD || { version: '0', code: 0, shell: 0 };
  var isSite = location.protocol === 'https:' || location.protocol === 'http:';
  var store = window.localStorage;
  // iPhone / iPad (iPadOS reports a Mac with touch); "standalone" = opened from the Home Screen icon
  var ua = navigator.userAgent;
  window.ITV_IOS = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (window.ITV_IOS) {
    document.documentElement.classList.add('ios');
    if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) document.documentElement.classList.add('ios-standalone');
  }
  var live = null;

  function get(k) { try { return store.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v == null) store.removeItem(k); else store.setItem(k, v); } catch (e) {} }

  if (!isSite) {
    try { live = JSON.parse(get('itv_live') || 'null'); } catch (e) { live = null; }
    var settings = {};
    try { settings = JSON.parse(get('itv_settings') || '{}') || {}; } catch (e) {}
    var forcedLocal = false;
    try { forcedLocal = sessionStorage.getItem('itv_local') === '1'; } catch (e) {}
    if (live && get('itv_pending') === String(live.code)) set('itv_bad', String(live.code)); // last start never finished
    if (live && live.code > (parseInt(get('itv_bad') || '0', 10))) store.removeItem('itv_bad');
    if (!live || !(live.code > BUILD.code) || settings.liveUpdates === false || forcedLocal ||
        (live.shell || 0) > (BUILD.shell || 0) || get('itv_bad') === String(live.code)) {
      live = null;
    }
  }

  var base = live ? REMOTE : '';
  var q = live ? '?v=' + live.code : '';
  window.ITV_BASE = base;       // where relative assets (channel logos) of this build live
  window.ITV_LIVE = live;       // the live-update build in use, or null for the installed one
  if (live) set('itv_pending', String(live.code));

  var failed = false;
  function fallback() {
    // A file of the live build could not load (offline, bad build): start again from the installed copy.
    if (!live || failed) return;
    failed = true;
    set('itv_bad', String(live.code));
    try { sessionStorage.setItem('itv_local', '1'); } catch (e) {}
    location.reload();
  }

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = base + 'style.css' + q;
  document.head.appendChild(css);

  // Load all scripts in parallel while preserving exact execution order (async = false).
  var files = ['ui.js', 'channels.js', 'dub.js', 'tvguide.js', 'gdrive.js', 'app.js'];
  for (var i = 0; i < files.length; i++) {
    var s = document.createElement('script');
    s.src = base + files[i] + q;
    s.async = false;
    s.onerror = fallback;
    document.body.appendChild(s);
  }

  // The installable web app (PWA) on the https site only.
  if (location.protocol === 'https:' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
