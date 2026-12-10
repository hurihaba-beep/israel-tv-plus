/**
 * Israel TV+ service worker (site only).
 *
 * - Never touches live media: any request to another host (every stream, radio, EPG mirror), any Range request,
 *   and any .m3u8 / .ts / .m4s / .aac / .mp3 / .mp4 / .mpd goes straight to the network, uncached.
 * - App code and the channel list (html, js, css, json, webmanifest): network first, cache only as an offline fallback,
 *   so a new build is picked up on the next start.
 * - Static images and fonts of this site (logos, icons, posters): cache first.
 */
var VERSION = 'itv-sw-2';
var SHELL = ['./', './index.html', './style.css', './fonts.css', './version.js', './boot.js', './ui.js', './channels.js',
  './dub.js', './tvguide.js', './gdrive.js', './app.js', './assets/hls.min.js', './assets/qrcode.js', './icon.png',
  './manifest.webmanifest', './assets/app/apple-touch-icon-180.png'];
var MEDIA = /\.(m3u8|m3u|ts|m4s|aac|mp3|mp4|m4a|mpd|webm|ogg)(\?|$)/i;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).catch(function () { }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;            // streams, radio, Google sign-in: untouched
  if (req.headers.has('range') || MEDIA.test(url.pathname)) return;
  if (req.destination === 'video' || req.destination === 'audio') return;

  if (/\.(png|jpe?g|webp|gif|svg|ico|woff2?|ttf)$/i.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    }));
    return;
  }

  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error());
    });
  }));
});
